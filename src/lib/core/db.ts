import "server-only";
import { AsyncLocalStorage } from "node:async_hooks";
import { randomUUID } from "node:crypto";
import postgres from "postgres";
import { cache as perRequestCache } from "react";
import { LOCKDOWN_SQL, SCHEMA_SQL, SCHEMA_VERSION } from "@/lib/core/db-schema";
import { hashPassword } from "@/lib/auth/password";
import { forgetWritten } from "@/lib/core/memo";
import { SEED_CARD_FOCUS, SEED_CARD_RARITY, SEED_COURSES } from "@/lib/core/seed-data";

/**
 * Base de datos: Postgres (Supabase en producción; un Postgres local para probar).
 * La dirección va en DATABASE_URL. En Cloudflare se usa Hyperdrive si existe (conexiones rápidas y reutilizadas).
 *
 * Se escribe como antes: db.prepare("SELECT … WHERE id = ?").get(id), pero con await.
 * Los «?» se convierten en $1, $2… Los números enteros llegan como número y los sí/no como 1/0 (como en SQLite).
 */

export function newId() {
  return randomUUID().replace(/-/g, "").slice(0, 16);
}

type Param = string | number | null;
type Sql = postgres.Sql<Record<string, never>>;
type Stmt = {
  get: (...p: Param[]) => Promise<unknown>;
  all: (...p: Param[]) => Promise<unknown[]>;
  run: (...p: Param[]) => Promise<{ changes: number }>;
};

const onWorkers = typeof navigator !== "undefined" && navigator.userAgent === "Cloudflare-Workers";

function connect(url: string, max: number, hyperdrive = false): Sql {
  const local = /@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(url);
  return postgres(url, {
    max,
    // Hyperdrive ya cifra el camino hasta Supabase y conoce los tipos: no hace falta preguntarlos al conectar.
    fetch_types: !hyperdrive,
    // El «pooler» de Supabase (puerto 6543) y Hyperdrive no siempre guardan sentencias preparadas.
    prepare: false,
    // Fuera de tu ordenador, siempre cifrado.
    ssl: local || hyperdrive ? false : "require",
    idle_timeout: 20,
    connect_timeout: 10,
    connection: { TimeZone: "UTC", application_name: "escuela" },
    onnotice: () => {},
    types: {
      // COUNT, SUM y las columnas enteras (BIGINT) llegan como número, no como texto.
      int8: { to: 20, from: [20, 1700], serialize: (x: number) => String(x), parse: (x: string) => Number(x) },
      // Los sí/no como 1/0, igual que antes.
      bool: { to: 16, from: [16], serialize: (x: unknown) => (x ? "t" : "f"), parse: (x: string) => (x === "t" ? 1 : 0) },
    },
  }) as unknown as Sql;
}

const g = globalThis as unknown as { __sql?: Sql; __ready?: Promise<void> };
const perRequest = new WeakMap<object, Sql>();

/** El cliente de esta petición (Cloudflare no deja reutilizar conexiones entre peticiones) o el de siempre (Node). */
async function client(): Promise<Sql> {
  if (onWorkers) {
    const { getCloudflareContext } = await import("@opennextjs/cloudflare");
    const { env, ctx } = getCloudflareContext();
    const key = ctx as object;
    let c = perRequest.get(key);
    if (!c) {
      const e = env as unknown as { HYPERDRIVE?: { connectionString: string }; DATABASE_URL?: string };
      const url = e.HYPERDRIVE?.connectionString ?? e.DATABASE_URL ?? process.env.DATABASE_URL;
      if (!url) throw new Error("Falta DATABASE_URL (o el enlace HYPERDRIVE) en Cloudflare.");
      c = connect(url, 5, !!e.HYPERDRIVE);
      perRequest.set(key, c);
    }
    return c;
  }
  if (!g.__sql) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("Falta DATABASE_URL en .env.local (la dirección de la base de datos).");
    g.__sql = connect(url, Number(process.env.DB_POOL || 10));
  }
  return g.__sql;
}

/** «?» y «?1» → $1… (sin tocar lo que va entre comillas). Se guarda cada traducción. */
const cache = new Map<string, string>();
export function toPg(sql: string): string {
  const hit = cache.get(sql);
  if (hit !== undefined) return hit;
  let out = "";
  let n = 0;
  for (let i = 0; i < sql.length; i++) {
    const ch = sql[i];
    if (ch === "'" || ch === '"') {
      const j = sql.indexOf(ch, i + 1);
      const end = j < 0 ? sql.length : j;
      out += sql.slice(i, end + 1);
      i = end;
    } else if (ch === "?") {
      const m = /^\d+/.exec(sql.slice(i + 1));
      if (m) {
        out += "$" + m[0];
        i += m[0].length;
      } else out += "$" + ++n;
    } else out += ch;
  }
  // Postgres pasa a minúsculas los nombres sin comillas: «AS lessonsToday» se queda tal cual con comillas.
  out = out.replace(/\bAS ([a-z][a-z0-9_]*[A-Z][A-Za-z0-9_]*)\b/g, 'AS "$1"');
  // «fecha > datetime('now', '-7 days')»: Postgres repetía el cálculo en cada fila. Entre paréntesis, con SELECT, lo hace una sola vez.
  out = out.replace(/([<>]=?\s*)((?:datetime|sqldate)\('now'(?:,\s*(?:'[^']*'|\$\d+))?\))/g, "$1(SELECT $2)");
  if (cache.size < 5000) cache.set(sql, out);
  return out;
}

// La transacción en curso de esta petición (si hay una): todas sus consultas van por la misma conexión.
const current = new AsyncLocalStorage<Sql>();

async function conn(): Promise<Sql> {
  const t = current.getStore();
  if (t) return t;
  await ready();
  return client();
}

// Para medir: DB_PROFILE=1 escribe en la consola cada consulta y lo que tarda (nunca los valores).
const profile = !!process.env.DB_PROFILE;

/**
 * Un viaje en vez de dos: si cada valor lleva su tipo (texto o número), Postgres no tiene que «describir» la
 * consulta antes de ejecutarla. Con la base de datos lejos (20–40 ms por viaje) es la mitad del tiempo, y además
 * las consultas que se lanzan a la vez pueden ir juntas por la misma conexión.
 * Si una consulta no acepta los tipos (p. ej. un texto donde la columna es un número), se repite sin tipos
 * y se recuerda para la próxima.
 * Dentro de una transacción un error la anularía entera: allí solo van con tipos las consultas que ya se sabe que
 * los aceptan. Las nuevas van como siempre y, aparte (fuera de la transacción), se le pregunta a Postgres si las
 * aceptaría, sin ejecutarlas; desde entonces ya van directas.
 */
const untyped = new Set<string>();
const typedOk = new Set<string>();
const TYPE_ERRORS = new Set(["42883", "42804", "42725", "42P18"]);
const typed = (c: Sql, params: Param[]) =>
  params.map((p) => (typeof p === "string" ? c.typed(p, 25) : typeof p === "number" ? c.typed(p, Number.isInteger(p) ? 20 : 701) : p));
const isTypeError = (e: unknown) => TYPE_ERRORS.has((e as { code?: string }).code ?? "");
const remember = (set: Set<string>, sql: string) => set.size < 5000 && set.add(sql);

const learning = new Set<string>();
async function learnTypes(sql: string, text: string, params: Param[]) {
  if (learning.has(sql)) return;
  learning.add(sql);
  try {
    const c = await client();
    await c.unsafe(text, typed(c, params) as never[]).describe();
    remember(typedOk, sql);
  } catch (e) {
    if (isTypeError(e)) remember(untyped, sql);
  } finally {
    learning.delete(sql);
  }
}

async function run(c: Sql, sql: string, params: Param[], inTx: boolean) {
  // Postgres no admite el carácter nulo (\0) en un texto: se quita siempre (si no, una búsqueda o un formulario raro rompe la página)
  if (params.some((x) => typeof x === "string" && x.includes("\0"))) params = params.map((x) => (typeof x === "string" ? x.replaceAll("\0", "") : x));
  const text = toPg(sql);
  if (!params.length || untyped.has(sql)) return c.unsafe(text, params as never[]);
  if (inTx && !typedOk.has(sql)) {
    void learnTypes(sql, text, params);
    return c.unsafe(text, params as never[]);
  }
  try {
    const r = await c.unsafe(text, typed(c, params) as never[]);
    if (!inTx) remember(typedOk, sql);
    return r;
  } catch (e) {
    if (inTx || !isTypeError(e)) throw e;
    remember(untyped, sql);
    return c.unsafe(text, params as never[]);
  }
}

/**
 * Memoria de cada petición: si una página pide lo mismo dos veces (la cabecera y la página, por ejemplo),
 * la segunda vez no se va a la base de datos. Lo que escribe la propia petición la invalida, así que nunca se lee
 * algo viejo después de cambiarlo. Lo que escriben a la vez otras personas no la borra: dentro de una misma página
 * (unos cientos de milisegundos) da igual, y así con mucha gente la memoria sigue sirviendo.
 * Dentro de una transacción siempre se pregunta.
 */
const READ = /^\s*select\b/i;
const requestState = perRequestCache(() => ({ gen: 0, reads: new Map<string, { gen: number; rows: Promise<postgres.RowList<postgres.Row[]>> }>() }));

async function query(sql: string, params: Param[]) {
  if (current.getStore() || !READ.test(sql)) {
    let changed = true;
    try {
      const r = await send(sql, params);
      // Un «inserta si no existe» que ya existía no cambia nada: la memoria sigue valiendo.
      changed = READ.test(sql) || r.count !== 0;
      return r;
    } finally {
      if (changed && !READ.test(sql)) {
        requestState().gen++;
        forgetWritten(sql);
      }
    }
  }
  const state = requestState();
  const key = `${sql}\u0000${JSON.stringify(params)}`;
  const hit = state.reads.get(key);
  if (hit && hit.gen === state.gen) return hit.rows;
  const rows = send(sql, params);
  state.reads.set(key, { gen: state.gen, rows });
  rows.catch(() => state.reads.delete(key));
  return rows;
}

async function send(sql: string, params: Param[]) {
  const inTx = !!current.getStore();
  const c = await conn();
  if (!profile) return run(c, sql, params, inTx);
  const t0 = performance.now();
  try {
    return await run(c, sql, params, inTx);
  } finally {
    console.log(`[db] ${(performance.now() - t0).toFixed(1)}ms @${t0.toFixed(0)} ${sql.replace(/\s+/g, " ").trim().slice(0, 140)}`);
  }
}

export const db = {
  prepare(sql: string): Stmt {
    return {
      get: async (...p) => {
        const r = await query(sql, p);
        return r[0] ? { ...r[0] } : undefined;
      },
      all: async (...p) => (await query(sql, p)).map((r) => ({ ...r })),
      run: async (...p) => ({ changes: (await query(sql, p)).count }),
    };
  },
  /** Varias sentencias sin parámetros (estructura, mantenimiento). */
  async exec(sql: string) {
    const c = await conn();
    await c.unsafe(sql);
  },
};

/**
 * Todo o nada: si algo falla a mitad, no queda nada a medias (ni monedas cobradas sin premio).
 *
 * Quién espera a quién (candados de la base de datos, valen aunque haya muchas copias de la web a la vez):
 * - Con «llaves», solo esperan las transacciones que comparten alguna: «u:<id>» para lo de un alumno (sus monedas,
 *   sobres, cofres…), «vm» para el mapa del juego (países, equipos, temporadas) y «atk:<id>» para una partida.
 *   Así 30 alumnos abriendo cofres a la vez no hacen cola entre ellos; dos cobros del mismo alumno, sí.
 * - Sin llaves, la transacción va sola: espera a que acaben todas las demás y las demás la esperan a ella
 *   (como antes con BEGIN IMMEDIATE). Para lo del administrador y lo raro.
 * Las llaves se cogen siempre en el mismo orden (partida → mapa → alumnos) para que nunca se crucen dos esperas.
 * Si ya estamos dentro de una, se reutiliza y se cogen las llaves que falten.
 */
const LOCKS = 7071;
const keyNum = (k: string) => {
  let h = 2166136261;
  for (const ch of k) h = Math.imul(h ^ ch.codePointAt(0)!, 16777619);
  return h | 0;
};
const rank = (k: string) => (k.startsWith("atk:") ? 0 : k === "vm" ? 1 : 2);
const ordered = (keys: string[]) => [...new Set(keys)].sort((a, b) => rank(a) - rank(b) || (a < b ? -1 : a > b ? 1 : 0));
const lockList = (keys: string[]) => keys.map((k) => `pg_advisory_xact_lock(${LOCKS}, ${keyNum(k)})`).join(", ");
const held = new WeakMap<object, Set<string>>();

export async function tx<T>(fn: () => Promise<T>, ...keys: string[]): Promise<T> {
  const open = current.getStore();
  if (open) {
    const have = held.get(open)!;
    const need = have.has("*") ? [] : ordered(keys).filter((k) => !have.has(k));
    if (need.length) {
      await open.unsafe(`SELECT ${lockList(need)}`);
      for (const k of need) have.add(k);
    }
    return fn();
  }
  await ready();
  const c = await client();
  const state = requestState();
  const before = state.gen;
  const want = ordered(keys);
  return (await c.begin(async (t) => {
    // Nadie se queda esperando para siempre: si algo se atasca, se cancela y el alumno ve «vuelve a intentarlo».
    // Todo en un solo viaje a la base de datos.
    await t.unsafe(
      "SET LOCAL lock_timeout = '10s'; SET LOCAL statement_timeout = '15s'; SET LOCAL idle_in_transaction_session_timeout = '20s'; " +
        (want.length ? `SELECT pg_advisory_xact_lock_shared(${LOCKS}), ${lockList(want)}` : `SELECT pg_advisory_xact_lock(${LOCKS})`),
    );
    if (profile) console.log(`[db] tx [${want.join(" ") || "sola"}] ${new Error().stack?.split("\n")[3]?.trim() ?? ""}`);
    held.set(t, new Set(want.length ? want : ["*"]));
    return current.run(t as unknown as Sql, fn);
    // Al terminar (o deshacerse) se vuelve a invalidar, por si esta petición leyó algo entre medias. Si no cambió nada, no hace falta.
  }).finally(() => state.gen !== before && state.gen++)) as T;
}

/** Prepara la base de datos la primera vez (estructura, protección y datos iniciales). Solo hace algo si hace falta. */
let prepared = false;
async function ready(): Promise<void> {
  if (prepared) return;
  // En Cloudflare cada petición espera lo suyo (no se comparten esperas entre peticiones); la comprobación es una consulta.
  if (onWorkers) await setup();
  else
    await (g.__ready ??= setup().catch((e) => {
      g.__ready = undefined;
      throw e;
    }));
  prepared = true;
}

async function setup() {
  const c = await client();
  const ok = await c
    .unsafe("SELECT value FROM app_meta WHERE key = 'schema_version'")
    .then((r) => Number(r[0]?.value ?? 0) >= SCHEMA_VERSION)
    .catch(() => false);
  if (ok) return;
  await c.begin(async (t) => {
    await t.unsafe("SELECT pg_advisory_xact_lock(7072)");
    await t.unsafe(SCHEMA_SQL);
    await t.unsafe(LOCKDOWN_SQL);
    await current.run(t as unknown as Sql, seed);
    await t.unsafe(
      "INSERT INTO app_meta (key, value) VALUES ('schema_version', $1) ON CONFLICT (key) DO UPDATE SET value = excluded.value",
      [String(SCHEMA_VERSION)],
    );
  });
}

async function seed() {
  if (!(await db.prepare("SELECT 1 FROM community WHERE id = 1").get())) {
    await db
      .prepare("INSERT INTO community (id, name, avatar, description) VALUES (1, ?, ?, ?)")
      .run("IA para Vivir Mejor (by Pau)", "/seed/logo-escuela.webp", "La comunidad para aprender a usar la IA y vivir mejor.");
  }

  if (!(await db.prepare("SELECT 1 FROM users WHERE role = 'admin'").get())) {
    const adminEmail = (process.env.ADMIN_EMAIL || "admin@local").toLowerCase();
    const password = process.env.ADMIN_PASSWORD || "";
    // En producción no se crea nunca un admin con una contraseña de ejemplo o corta.
    if (process.env.NODE_ENV === "production" && (password.length < 12 || /^(cambiame|admin|password)/i.test(password))) {
      throw new Error("Falta ADMIN_PASSWORD (mínimo 12 caracteres) para crear el administrador.");
    }
    await db
      .prepare("INSERT INTO users (id, email, name, password_hash, role, avatar) VALUES (?, ?, ?, ?, 'admin', ?)")
      .run(newId(), adminEmail, process.env.ADMIN_NAME || "Pau", hashPassword(password || "cambiame"), "/seed/avatar.png");
  }

  const { n: courses } = (await db.prepare("SELECT COUNT(*) AS n FROM courses").get()) as { n: number };
  if (courses === 0) {
    for (const [i, c] of SEED_COURSES.entries()) {
      const id = newId();
      await db
        .prepare("INSERT INTO courses (id, title, description, cover, position) VALUES (?, ?, ?, ?, ?)")
        .run(id, c.title, c.description, `/seed/covers/${String(i + 1).padStart(2, "0")}.webp`, i);
      await db.prepare("INSERT INTO modules (id, course_id, title, position) VALUES (?, ?, 'Módulo 1', 0)").run(newId(), id);
    }
  }

  const { n: cats } = (await db.prepare("SELECT COUNT(*) AS n FROM categories").get()) as { n: number };
  if (cats === 0) {
    const list: [string, string, number][] = [
      ["General", "💬", 0],
      ["Preséntate", "👋", 0],
      ["Dudas", "🙋", 0],
      ["Logros", "🏆", 0],
      ["Anuncios", "📣", 1],
    ];
    for (const [i, [name, emoji, adminsOnly]] of list.entries())
      await db.prepare("INSERT INTO categories (id, name, emoji, position, admins_only) VALUES (?, ?, ?, ?, ?)").run(newId(), name, emoji, i, adminsOnly);
  }

  // Los personajes del juego se dan de alta en el esquema (db-schema.ts, desde GAME_CHARACTERS de vm-rules.ts).

  // Un cromo por cada curso que todavía no lo tenga (los de «próximamente», sin activar)
  const missing = (await db
    .prepare("SELECT c.id, c.title, c.position FROM courses c WHERE NOT EXISTS (SELECT 1 FROM cards k WHERE k.course_id = c.id)")
    .all()) as { id: string; title: string; position: number }[];
  for (const c of missing) {
    const comingSoon = /próximamente/i.test(c.title);
    await db
      .prepare("INSERT INTO cards (id, course_id, name, focus, rarity, active, position) VALUES (?, ?, ?, ?, ?, ?, ?)")
      .run(
        newId(),
        c.id,
        c.title.replace(/^[^\p{L}\d]+/u, "").trim() || c.title,
        SEED_CARD_FOCUS[c.position] ?? 75,
        SEED_CARD_RARITY[c.position] ?? "comun",
        comingSoon ? 0 : 1,
        c.position,
      );
  }
}
