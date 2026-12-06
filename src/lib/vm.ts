import "server-only";
import { randomBytes, randomInt } from "node:crypto";
import { balanceOf } from "./coins";
import { pathOf } from "./game-path";
import { rankOf } from "./game-rank";
import { db, tx } from "./db";
import { UserError } from "./errors";
import { dayKey } from "./game";
import WORLD_DATA from "./world-data.json";
import type { Country } from "./world-rules";
import {
  ABILITIES,
  abilityText,
  abilityValue,
  ACTIVE_DAYS,
  ATTACKS_PER_DAY,
  CAPITALS,
  CARD_ABILITY,
  DECAY_AFTER_DAYS,
  DEFEND_HOURS,
  FIVE,
  GRACE_MS,
  isAbility,
  isTeam,
  MAX_DAMAGE,
  maxDef,
  worldScale,
  MAX_NOTICES_PER_DAY,
  MAX_OPEN_RETOS,
  MAX_PENDING_DEFENSES,
  NEW_DAYS,
  PRIZE,
  scaled,
  QUESTION_MS,
  MAX_EXTRA_MS,
  QUESTIONS,
  questionPoints,
  RESCUE_HOURS,
  REVENGE_HOURS,
  SHELF_ABILITY,
  startDefense,
  TEAM_IDS,
  TEAMS,
  UNLOCKS,
  WIN_FREE,
  WIN_FREE_NEW,
  type AbilityId,
  type TeamId,
  type UnlockId,
} from "./vm-rules";

/**
 * «La vuelta al mundo»: el motor del juego. Todo lo decide el servidor (docs/juego-vuelta-al-mundo.md).
 * Las horas son siempre las del servidor; el navegador solo enseña y envía lo que pulsas.
 */

type Who = { id: string; role: string };

export const WORLD = WORLD_DATA as Country[];
const BY_ID = new Map(WORLD.map((c) => [c.id, c]));
export const countryOf = (id: unknown) => (typeof id === "string" ? BY_ID.get(id) : undefined);
export const countryName = (id: string) => BY_ID.get(id)?.name ?? id;

const sql = (ms: number) => new Date(ms).toISOString().slice(0, 19).replace("T", " ");
const parseSql = (s: string) => Date.parse(s.replace(" ", "T") + (s.endsWith("Z") ? "" : "Z"));
const uid = () => randomBytes(8).toString("hex");

// ---------- Equipos ----------

export function teamOf(userId: string): TeamId | null {
  const r = db.prepare("SELECT team FROM vm_members WHERE user_id = ?").get(userId) as { team: string } | undefined;
  return r && isTeam(r.team) ? r.team : null;
}

const activeSince = () => sql(Date.now() - ACTIVE_DAYS * 864e5);

/** Activos de cada equipo: han entrado en la web en los últimos 14 días. */
function teamCounts() {
  const rows = db
    .prepare(
      `SELECT m.team, COUNT(*) AS total, SUM(CASE WHEN u.last_seen_at >= ? THEN 1 ELSE 0 END) AS active
       FROM vm_members m JOIN users u ON u.id = m.user_id GROUP BY m.team`,
    )
    .all(activeSince()) as { team: string; total: number; active: number }[];
  const m = new Map(rows.map((r) => [r.team, r]));
  return TEAM_IDS.map((t) => ({ team: t, total: m.get(t)?.total ?? 0, active: m.get(t)?.active ?? 0 }));
}

/** Le toca equipo la primera vez que abre el juego: el que tenga menos activos (2). Los administradores no tienen. */
export function ensureMember(user: Who): TeamId | null {
  if (user.role === "admin") return null;
  const cur = teamOf(user.id);
  if (cur) return cur;
  return tx(() => {
    const again = teamOf(user.id);
    if (again) return again;
    const c = teamCounts();
    const minA = Math.min(...c.map((x) => x.active));
    let pool = c.filter((x) => x.active === minA);
    const minT = Math.min(...pool.map((x) => x.total));
    pool = pool.filter((x) => x.total === minT);
    const team = pool[randomInt(pool.length)].team;
    db.prepare("INSERT INTO vm_members (user_id, team) VALUES (?, ?)").run(user.id, team);
    // Los personajes que ya tenía no se presentan uno a uno (9.3)
    db.prepare("INSERT OR IGNORE INTO vm_intro (user_id, card_id, seen_at) SELECT user_id, card_id, datetime('now') FROM user_cards WHERE user_id = ?").run(user.id);
    return team;
  });
}

export function teamMembers(team: TeamId) {
  return db
    .prepare(
      `SELECT u.id, u.name, u.avatar, u.last_seen_at FROM vm_members m JOIN users u ON u.id = m.user_id
       WHERE m.team = ? ORDER BY u.last_seen_at DESC NULLS LAST, u.name`,
    )
    .all(team) as { id: string; name: string; avatar: string | null; last_seen_at: string | null }[];
}

/** Primera semana: cuenta creada hace menos de 7 días. */
export function isNewbie(userId: string) {
  const r = db.prepare("SELECT created_at FROM users WHERE id = ?").get(userId) as { created_at: string } | undefined;
  return !!r && Date.now() - parseSql(r.created_at) < NEW_DAYS * 864e5;
}

// ---------- Personajes y habilidades ----------

export type Power = { ability: AbilityId; value: number; level: number; card: string };
export type Powers = Partial<Record<AbilityId, Power>>;

type CardRow = { id: string; name: string; image: string | null; focus: number; rarity: string; ability: string; shelf: string | null; course_id: string | null; course_title: string | null };

const CARD_SQL = `SELECT k.id, k.name, COALESCE(k.image, c.cover) AS image, k.focus, k.rarity, k.ability, c.shelf, k.course_id, c.title AS course_title
  FROM cards k LEFT JOIN courses c ON c.id = k.course_id`;

/** Habilidad de un personaje: la suya si es especial; si es de curso, la de la familia de su curso. */
export function abilityOf(card: { id?: string; ability: string; shelf: string | null }): AbilityId | null {
  if (card.id && CARD_ABILITY[card.id]) return CARD_ABILITY[card.id];
  if (isAbility(card.ability)) return card.ability;
  return card.shelf && SHELF_ABILITY[card.shelf] ? SHELF_ABILITY[card.shelf] : null;
}

export type MyCard = CardRow & { level: number; copies: number; version: string; holo: boolean; ab: AbilityId | null; text: string | null };

/** Tus personajes despiertos, con su habilidad y nivel. */
export function myCards(userId: string): MyCard[] {
  return (
    db
      .prepare(
        `SELECT k.id, k.name, COALESCE(k.image, c.cover) AS image, k.focus, k.rarity, k.ability, c.shelf, k.course_id, c.title AS course_title,
                uc.level, uc.copies, uc.version, uc.holo_at IS NOT NULL AS holo
         FROM user_cards uc JOIN cards k ON k.id = uc.card_id LEFT JOIN courses c ON c.id = k.course_id
         WHERE uc.user_id = ? ORDER BY uc.level DESC, k.position`,
      )
      .all(userId) as (CardRow & { level: number; copies: number; version: string; holo: number })[]
  ).map((r) => {
    const ab = abilityOf(r);
    return { ...r, holo: !!r.holo, ab, text: ab ? abilityText(ab, r.level) : null };
  });
}

export function lockedCards(userId: string) {
  return db
    .prepare(`${CARD_SQL.replace("FROM cards k", ", l.version FROM vm_locked l JOIN cards k ON k.id = l.card_id")} WHERE l.user_id = ?`)
    .all(userId) as (CardRow & { version: string })[];
}

/** Tus 5 tal cual están guardados: en tu equipo o, si no estás en ninguno (administradores), aparte. */
export function rawFive(userId: string): string {
  const r = (db.prepare("SELECT five FROM vm_members WHERE user_id = ?").get(userId) ??
    db.prepare("SELECT five FROM vm_five_solo WHERE user_id = ?").get(userId)) as { five: string } | undefined;
  return r?.five ?? "[]";
}
export function writeFive(userId: string, ids: string[]) {
  const json = JSON.stringify(ids);
  if (db.prepare("UPDATE vm_members SET five = ? WHERE user_id = ?").run(json, userId).changes === 0)
    db.prepare("INSERT INTO vm_five_solo (user_id, five) VALUES (?, ?) ON CONFLICT(user_id) DO UPDATE SET five = excluded.five").run(userId, json);
}

export function fiveOf(userId: string): string[] {
  const r = { five: rawFive(userId) };
  try {
    const ids = JSON.parse(r?.five ?? "[]");
    return Array.isArray(ids) ? ids.filter((x): x is string => typeof x === "string").slice(0, FIVE) : [];
  } catch {
    return [];
  }
}

/** Habilidades de tus 5. Si hay varias iguales, solo cuenta la mejor (no se suman). */
export function powersOf(userId: string): Powers {
  const five = new Set(fiveOf(userId));
  if (!five.size) return {};
  const out: Powers = {};
  for (const c of myCards(userId)) {
    if (!five.has(c.id) || !c.ab) continue;
    const value = abilityValue(c.ab, c.level);
    const cur = out[c.ab];
    if (!cur || value > cur.value || (value === cur.value && c.level > cur.level)) out[c.ab] = { ability: c.ab, value, level: c.level, card: c.name };
  }
  return out;
}
const pv = (p: Powers, a: AbilityId) => p[a]?.value ?? 0;

// ---------- Monedas, sobres y avisos ----------

function coins(userId: string, amount: number, ref: string, note: string) {
  if (amount <= 0) return;
  db.prepare("INSERT OR IGNORE INTO coin_ledger (user_id, amount, kind, ref, note) VALUES (?, ?, 'mundo', ?, ?)").run(userId, amount, ref, note.slice(0, 120));
}

export function givePack(userId: string, source: string, ref: string) {
  db.prepare("INSERT OR IGNORE INTO vm_packs (id, user_id, source, ref) VALUES (?, ?, ?, ?)").run(uid(), userId, source, ref);
}

/** Aviso en la portada del juego. Como mucho 5 al día por persona (8). */
function notice(userId: string | null | undefined, code: string, emoji: string, title: string, text = "", href = "/juego") {
  if (!userId) return;
  const today = (
    db.prepare("SELECT COUNT(*) AS n FROM game_notices WHERE user_id = ? AND code LIKE 'vm:%' AND created_at >= datetime('now', '-1 day')").get(userId) as { n: number }
  ).n;
  if (today >= MAX_NOTICES_PER_DAY) return;
  db.prepare("INSERT OR IGNORE INTO game_notices (user_id, code, emoji, title, text, href) VALUES (?, ?, ?, ?, ?, ?)").run(
    userId,
    `vm:${code}`.slice(0, 120),
    emoji,
    title.slice(0, 120),
    text.slice(0, 300),
    href,
  );
}
function noticeTeam(team: string, code: string, emoji: string, title: string, text = "", href = "/juego", except?: string | null) {
  for (const m of db.prepare("SELECT user_id FROM vm_members WHERE team = ?").all(team) as { user_id: string }[])
    if (m.user_id !== except) notice(m.user_id, `${code}:${m.user_id}`, emoji, title, text, href);
}

// ---------- Lo que se abre poco a poco (9.1) ----------

export type UnlockState = Record<UnlockId, boolean>;

export function unlocksOf(user: Who): UnlockState {
  const all = Object.keys(UNLOCKS) as UnlockId[];
  if (user.role === "admin") return Object.fromEntries(all.map((k) => [k, true])) as UnlockState;
  const have = new Set((db.prepare("SELECT code FROM vm_unlocks WHERE user_id = ?").all(user.id) as { code: string }[]).map((r) => r.code));
  const m = db.prepare("SELECT joined_at FROM vm_members WHERE user_id = ?").get(user.id) as { joined_at: string } | undefined;
  if (!m) return Object.fromEntries(all.map((k) => [k, false])) as UnlockState;
  const cards = (db.prepare("SELECT COUNT(*) AS n FROM user_cards WHERE user_id = ?").get(user.id) as { n: number }).n;
  // Todo sale del camino del juego (se abre aprendiendo); los personajes, además, necesitan tener alguno
  const path = new Map(pathOf(user).map((x) => [x.id, x.state === "open"]));
  const now: Record<UnlockId, boolean> = {
    libres: true,
    racha: !!path.get("racha"),
    tienda: !!path.get("tienda"),
    retos: !!path.get("retos"),
    personajes: !!path.get("personajes") && cards > 0,
    social: !!path.get("social"),
  };
  const add = db.prepare("INSERT OR IGNORE INTO vm_unlocks (user_id, code) VALUES (?, ?)");
  for (const k of all) if (now[k] && !have.has(k)) add.run(user.id, k);
  // Lo que se abre no se vuelve a cerrar nunca
  return Object.fromEntries(all.map((k) => [k, now[k] || have.has(k)])) as UnlockState;
}

/** Lo que se acaba de abrir y aún no ha visto (una pantalla con una frase por cada cosa). */
export function newUnlocks(user: Who) {
  if (user.role === "admin") return [];
  unlocksOf(user);
  return (db.prepare("SELECT code FROM vm_unlocks WHERE user_id = ? AND seen_at IS NULL ORDER BY at").all(user.id) as { code: string }[])
    .map((r) => r.code as UnlockId)
    .filter((c) => c in UNLOCKS)
    .map((c) => ({ code: c, ...UNLOCKS[c] }));
}

export function requireUnlock(user: Who, k: UnlockId) {
  if (!unlocksOf(user)[k]) throw new UserError("Eso aún no se ha abierto. Sigue jugando y se abrirá solo.");
}

// ---------- Banco de preguntas ----------

export type GameQuestion = { id: string; question: string; options: string[]; correct: number; explanation: string; lesson_id: string };

function questionById(id: string): GameQuestion | null {
  const q = db.prepare("SELECT id, question, options, correct, explanation, lesson_id FROM game_questions WHERE id = ?").get(id) as
    | (Omit<GameQuestion, "options"> & { options: string })
    | undefined;
  if (!q) return null;
  try {
    const options = JSON.parse(q.options) as unknown;
    if (!Array.isArray(options) || options.length < 2) return null;
    return { ...q, options: options.map(String) };
  } catch {
    return null;
  }
}

/** Si una pregunta de la partida ya no existe (o está rota), pone otra aprobada en su lugar. */
function replaceQuestion(attackId: string, side: "a" | "d", idx: number, ids: string[]): GameQuestion | null {
  const used = new Set(ids);
  const pool = (db.prepare("SELECT id FROM game_questions WHERE status = 'aprobada'").all() as { id: string }[]).filter((r) => !used.has(r.id));
  for (let tries = 0; tries < 5 && pool.length; tries++) {
    const [pick] = pool.splice(randomInt(pool.length), 1);
    const q = questionById(pick.id);
    if (!q) continue;
    ids[idx] = q.id;
    db.prepare("UPDATE vm_attacks SET questions = ? WHERE id = ?").run(JSON.stringify(ids), attackId);
    db.prepare("UPDATE vm_answers SET question_id = ? WHERE attack_id = ? AND side = ? AND idx = ?").run(q.id, attackId, side, idx);
    return q;
  }
  return null;
}

export function approvedCount() {
  return (db.prepare("SELECT COUNT(*) AS n FROM game_questions WHERE status = 'aprobada'").get() as { n: number }).n;
}

/**
 * Preguntas para un ataque: salen de lo que has aprendido.
 * Casi todas, de lecciones que ya has hecho; una, de la siguiente lección de un curso que llevas (para que te pique la curiosidad).
 * Si aún has hecho pocas lecciones, el resto sale de la primera lección de cada curso (las más fáciles de empezar).
 * Dentro de cada grupo, primero las que no ha visto en 30 días.
 */
function pickQuestions(userId: string, n: number): string[] {
  const rows = db
    .prepare(
      `SELECT q.id, q.lesson_id, l.course_id, m.position AS mp, l.position AS lp,
              EXISTS (SELECT 1 FROM lesson_progress p WHERE p.user_id = ? AND p.lesson_id = q.lesson_id) AS done,
              (SELECT MAX(a.shown_at) FROM vm_answers a WHERE a.question_id = q.id AND a.user_id = ?) AS seen
       FROM game_questions q JOIN lessons l ON l.id = q.lesson_id JOIN modules m ON m.id = l.module_id
       WHERE q.status = 'aprobada'`,
    )
    .all(userId, userId) as { id: string; lesson_id: string; course_id: string; mp: number; lp: number; done: number; seen: number | null }[];
  if (rows.length < n) throw new UserError("Aún no hay bastantes preguntas para jugar. Vuelve pronto.");
  const cut = Date.now() - 30 * 864e5;
  const shuffle = <T,>(a: T[]) => {
    for (let i = a.length - 1; i > 0; i--) {
      const j = randomInt(i + 1);
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  /** Las no vistas hace poco, al azar; detrás, las vistas (las más antiguas primero). */
  const order = (list: typeof rows) => [
    ...shuffle(list.filter((r) => !r.seen || r.seen < cut)),
    ...list.filter((r) => r.seen && r.seen >= cut).sort((x, y) => (x.seen ?? 0) - (y.seen ?? 0)),
  ];
  const before = (x: (typeof rows)[number], y: (typeof rows)[number]) => x.mp - y.mp || x.lp - y.lp;
  /** La primera lección (con preguntas) que cumple la condición, en cada curso. */
  const firstLessons = (list: typeof rows) => {
    const best = new Map<string, (typeof rows)[number]>();
    for (const r of list) {
      const cur = best.get(r.course_id);
      if (!cur || before(r, cur) < 0) best.set(r.course_id, r);
    }
    return new Set([...best.values()].map((r) => r.lesson_id));
  };
  const learned = rows.filter((r) => r.done);
  const started = new Set(learned.map((r) => r.course_id));
  const nextIds = firstLessons(rows.filter((r) => !r.done && started.has(r.course_id)));
  const introIds = firstLessons(rows.filter((r) => !r.done));
  const next = rows.filter((r) => nextIds.has(r.lesson_id));
  const intro = rows.filter((r) => introIds.has(r.lesson_id) && !nextIds.has(r.lesson_id));

  const out: string[] = [];
  const take = (list: typeof rows, k: number) => {
    for (const r of order(list)) {
      if (out.length >= n || k <= 0) break;
      if (out.includes(r.id)) continue;
      out.push(r.id);
      k--;
    }
  };
  take(learned, n - 1); // lo que ya sabes
  take(next.length ? next : intro, 1); // una de la siguiente lección
  take(next, n);
  take(intro, n);
  take(learned, n);
  take(rows, n); // si aún faltan, cualquiera
  return shuffle(out.slice(0, n));
}

// ---------- El mapa ----------

/** Cuánta gente juega: alumnos (no administradores) que han jugado en los últimos 7 días. Se recalcula cada 10 minutos. */
let scaleCache = { at: 0, v: 1 };
export function activePlayers() {
  return (
    db
      .prepare("SELECT COUNT(DISTINCT a.user_id) AS n FROM vm_attacks a JOIN users u ON u.id = a.user_id WHERE u.role <> 'admin' AND a.created_at >= datetime('now', '-7 days')")
      .get() as { n: number }
  ).n;
}
/** Lo que se multiplica la defensa de todos los países según cuánta gente juega (vm-rules, worldScale). */
export function scaleNow() {
  if (Date.now() - scaleCache.at > 10 * 60e3) scaleCache = { at: Date.now(), v: worldScale(activePlayers()) };
  return scaleCache.v;
}

type Owner = { country: string; team: TeamId; defense: number | null; since: string; shield: number };

export function owners(): Map<string, Owner> {
  return new Map((db.prepare("SELECT country, team, defense, since, COALESCE(shield_until > datetime('now'), 0) AS shield FROM vm_countries").all() as Owner[]).map((r) => [r.country, r]));
}
function progressOf(team: TeamId): Map<string, number> {
  return new Map(
    (db.prepare("SELECT country, points FROM vm_progress WHERE team = ? AND points > 0").all(team) as { country: string; points: number }[]).map((r) => [r.country, r.points]),
  );
}

export type MapCountry = { id: string; owner: TeamId | null; capital: boolean; defense: number; max: number; progress: number; shield?: boolean };

/** Lo que necesita la pantalla del mapa, visto por un equipo (o por un administrador, sin equipo). */
export function mapView(team: TeamId | null) {
  const own = owners();
  const sc = scaleNow();
  const prog = team ? progressOf(team) : new Map<string, number>();
  const countries: MapCountry[] = WORLD.map((c) => {
    const o = own.get(c.id);
    return {
      id: c.id,
      owner: o?.team ?? null,
      capital: CAPITALS.has(c.id),
      defense: o ? Math.min(o.defense ?? 0, maxDef(c.id, c.t, sc)) : 0,
      max: maxDef(c.id, c.t, sc),
      shield: !!o?.shield,
      // Si ahora pide menos victorias (hay menos gente), la siguiente victoria lo conquista
      progress: o ? 0 : Math.min(prog.get(c.id) ?? 0, maxDef(c.id, c.t, sc) - 1),
    };
  });
  const teams = TEAM_IDS.map((t) => ({ id: t, countries: countries.filter((c) => c.owner === t).length }));
  return { countries, teams };
}

/** «A punto de caer»: los 3 países donde tu equipo está más cerca de ganar (3.4). */
export function almostThere(team: TeamId, countries: MapCountry[]) {
  const list = countries
    .filter((c) => !c.capital && c.owner !== team && (c.owner ? true : c.progress > 0))
    .map((c) => {
      const done = c.owner ? c.max - c.defense : c.progress;
      return { id: c.id, name: countryName(c.id), owner: c.owner, done, max: c.max, ratio: done / c.max };
    })
    .filter((c) => c.done > 0)
    .sort((a, b) => b.ratio - a.ratio || a.max - a.done - (b.max - b.done));
  return list.slice(0, 3);
}

/** Vista: los países enemigos más débiles (habilidad Vista). */
export function weakest(team: TeamId, n: number, countries: MapCountry[]) {
  return countries
    .filter((c) => c.owner && c.owner !== team && !c.capital)
    .sort((a, b) => a.defense - b.defense || b.max - a.max)
    .slice(0, n)
    .map((c) => ({ id: c.id, name: countryName(c.id), owner: c.owner!, defense: c.defense, max: c.max }));
}

export function worldNews(limit = 8) {
  return db
    .prepare(`SELECT l.kind, l.country, l.team, l.from_team, l.at, u.name AS user_name FROM vm_log l LEFT JOIN users u ON u.id = l.user_id ORDER BY l.id DESC LIMIT ?`)
    .all(limit) as { kind: string; country: string; team: TeamId; from_team: TeamId | null; at: string; user_name: string | null }[];
}

// ---------- Defensa con lecciones (3.3) ----------

/** Al completar una lección por primera vez: +1 de defensa (o lo que dé Estudio) al país más débil de su equipo. */
export function onLessonDone(userId: string, lessonId: string) {
  const team = teamOf(userId);
  if (!team) return;
  const first = db.prepare("INSERT OR IGNORE INTO vm_lesson_credit (user_id, lesson_id) VALUES (?, ?)").run(userId, lessonId);
  if (!first.changes) return;
  // Sobre gratis del día: el primer día que hace una lección
  givePack(userId, "diario", dayKey());
  let left = Math.max(1, pv(powersOf(userId), "estudio"));
  while (left > 0) {
    const mine = (db.prepare("SELECT country, defense FROM vm_countries WHERE team = ? AND defense IS NOT NULL").all(team) as { country: string; defense: number }[])
      .map((r) => ({ ...r, max: maxDef(r.country, BY_ID.get(r.country)?.t ?? 1, scaleNow()), tier: BY_ID.get(r.country)?.t ?? 1 }))
      .filter((r) => r.defense < r.max)
      .sort((a, b) => a.defense - b.defense || b.tier - a.tier);
    if (!mine.length) return;
    db.prepare("UPDATE vm_countries SET defense = defense + 1 WHERE country = ? AND defense < ?").run(mine[0].country, mine[0].max);
    left--;
  }
}

// ---------- Tareas del día (10): se hacen en cuanto alguien entra ----------

/** Cierra los retos caducados y aplica el desgaste de cada noche. Es seguro llamarlo muchas veces. */
export function vmTick() {
  // Se llama en cada visita: si algo falla aquí, se apunta y la página sigue funcionando
  try {
    tick();
  } catch (e) {
    console.error("[vm] tick", e);
  }
}

function tick() {
  const now = Date.now();
  // Retos sin respuesta a tiempo: gana el atacante. Si el defensor ya está respondiendo, le damos el tiempo de sus preguntas.
  const due = db
    .prepare("SELECT id FROM vm_attacks WHERE status = 'esperando' AND deadline <= ?")
    .all(sql(now - (QUESTIONS * (QUESTION_MS + MAX_EXTRA_MS + GRACE_MS) + 60_000))) as { id: string }[];
  const dueNoOne = db.prepare("SELECT id FROM vm_attacks WHERE status = 'esperando' AND deadline <= ? AND def_by IS NULL").all(sql(now)) as { id: string }[];
  for (const r of [...dueNoOne, ...due]) {
    try {
      tx(() => finishReto(r.id, true));
    } catch (e) {
      console.error("[vm] cerrar reto", r.id, e);
    }
  }
  // Avisos de las 6 últimas horas
  const late = db
    .prepare("SELECT id, defender_id, defender_team, country FROM vm_attacks WHERE status = 'esperando' AND def_by IS NULL AND deadline <= ?")
    .all(sql(now + RESCUE_HOURS * 36e5)) as { id: string; defender_id: string | null; defender_team: string; country: string }[];
  for (const r of late) {
    // Una sola vez por reto (si no, se repasaría a todo el equipo en cada visita)
    if (!db.prepare("INSERT OR IGNORE INTO vm_meta (key, value) VALUES (?, '1')").run(`sos:${r.id}`).changes) continue;
    notice(r.defender_id, `late:${r.id}`, "⏰", `Te quedan menos de 6 h para defender ${countryName(r.country)}`, "", `/juego/defender/${r.id}`);
    noticeTeam(r.defender_team, `sos:${r.id}`, "🆘", `${countryName(r.country)} está a punto de caer: defiéndelo tú`, "", `/juego/defender/${r.id}`, r.defender_id);
  }
  settlePeriods();
  // Desgaste: una vez por día
  const today = dayKey();
  const last = (db.prepare("SELECT value FROM vm_meta WHERE key = 'decay_day'").get() as { value: string } | undefined)?.value;
  if (last === today) return;
  tx(() => {
    const again = (db.prepare("SELECT value FROM vm_meta WHERE key = 'decay_day'").get() as { value: string } | undefined)?.value;
    if (again === today) return;
    db.prepare("INSERT INTO vm_meta (key, value) VALUES ('decay_day', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").run(today);
    if (!last) return; // el primer día no hay desgaste
    const nights = Math.min(7, Math.max(1, Math.round((Date.parse(today) - Date.parse(last)) / 864e5)));
    for (const t of TEAM_IDS) {
      const lessons = (
        db
          .prepare(
            `SELECT COUNT(*) AS n FROM lesson_progress p JOIN vm_members m ON m.user_id = p.user_id
             WHERE m.team = ? AND p.completed_at >= datetime('now', ?)`,
          )
          .get(t, `-${DECAY_AFTER_DAYS} days`) as { n: number }
      ).n;
      if (lessons > 0) continue;
      db.prepare("UPDATE vm_countries SET defense = MAX(1, defense - ?) WHERE team = ? AND defense IS NOT NULL").run(nights, t);
    }
  });
}

/**
 * Para avisar del desgaste en el mapa: días desde la última lección de alguien del equipo
 * (null si el equipo no tiene países, porque entonces no hay nada que perder).
 */
export function teamQuietDays(team: TeamId): number | null {
  const has = db.prepare("SELECT 1 FROM vm_countries WHERE team = ? AND defense IS NOT NULL LIMIT 1").get(team);
  if (!has) return null;
  const r = db
    .prepare(
      `SELECT MAX(p.completed_at) AS last FROM lesson_progress p JOIN vm_members m ON m.user_id = p.user_id WHERE m.team = ?`,
    )
    .get(team) as { last: string | null };
  if (!r.last) return DECAY_AFTER_DAYS;
  return Math.floor((Date.now() - Date.parse(r.last.replace(" ", "T") + "Z")) / 864e5);
}

// ---------- Continentes, lunes y meses (3.5 y 10) ----------

/** Equipo que controla cada continente: más de la mitad de sus países (sin contar capitales). */
export function continentControl(countries?: MapCountry[]) {
  const list = countries ?? mapView(null).countries;
  const out: { id: string; total: number; need: number; team: TeamId | null; count: number }[] = [];
  for (const cont of ["AF", "EU", "AS", "NA", "OC", "SA"]) {
    const inC = list.filter((c) => BY_ID.get(c.id)?.c === cont && !c.capital);
    const need = Math.floor(inC.length / 2) + 1;
    let best: TeamId | null = null;
    let count = 0;
    for (const t of TEAM_IDS) {
      const n = inC.filter((c) => c.owner === t).length;
      if (n > count) {
        count = n;
        best = t;
      }
    }
    out.push({ id: cont, total: inC.length, need, team: count >= need ? best : null, count });
  }
  return out;
}

export const mondayOf = (day: string) => {
  const d = new Date(day + "T12:00:00Z");
  const wd = (d.getUTCDay() + 6) % 7;
  return new Date(d.getTime() - wd * 864e5).toISOString().slice(0, 10);
};

/** Lo de cada lunes (sobres de continente) y cada mes (trofeos). Una sola vez por periodo. */
function settlePeriods() {
  const today = dayKey();
  const week = mondayOf(today);
  const meta = (k: string) => (db.prepare("SELECT value FROM vm_meta WHERE key = ?").get(k) as { value: string } | undefined)?.value;
  const setMeta = (k: string, v: string) => db.prepare("INSERT INTO vm_meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").run(k, v);
  if (meta("week") !== week) {
    tx(() => {
      if (meta("week") === week) return;
      const first = !meta("week");
      setMeta("week", week);
      if (first) return;
      // Sobre extra para quien ha jugado la semana pasada en un equipo que controla un continente
      const prev = new Date(Date.parse(week) - 7 * 864e5).toISOString().slice(0, 10);
      for (const c of continentControl()) {
        if (!c.team) continue;
        const players = db
          .prepare("SELECT DISTINCT a.user_id FROM vm_attacks a JOIN vm_members m ON m.user_id = a.user_id WHERE m.team = ? AND a.day >= ? AND a.day < ?")
          .all(c.team, prev, week) as { user_id: string }[];
        for (const p of players) givePack(p.user_id, "continente", `${week}:${c.id}`);
      }
    });
  }
  const month = today.slice(0, 7);
  if (meta("month") !== month) {
    tx(() => {
      if (meta("month") === month) return;
      const last = meta("month");
      setMeta("month", month);
      if (!last) return;
      const from = `${last}-01`;
      const to = `${month}-01`;
      // Trofeo de equipo: el que más países ha conquistado ese mes (si empatan, el de más lecciones)
      const rows = TEAM_IDS.map((t) => ({
        t,
        n: (db.prepare("SELECT COUNT(*) AS n FROM vm_log WHERE team = ? AND kind IN ('conquista', 'robo') AND at >= ? AND at < ?").get(t, from, to) as { n: number }).n,
        l: (
          db
            .prepare("SELECT COUNT(*) AS n FROM lesson_progress p JOIN vm_members m ON m.user_id = p.user_id WHERE m.team = ? AND p.completed_at >= ? AND p.completed_at < ?")
            .get(t, from, to) as { n: number }
        ).n,
      })).sort((a, b) => b.n - a.n || b.l - a.l);
      const winner = rows[0]?.n > 0 ? rows[0].t : null;
      if (winner) {
        const players = db
          .prepare("SELECT DISTINCT a.user_id FROM vm_attacks a JOIN vm_members m ON m.user_id = a.user_id WHERE m.team = ? AND a.day >= ? AND a.day < ?")
          .all(winner, from, to) as { user_id: string }[];
        // Aún no hay personaje del mes: 3 sobres a cada uno
        for (const p of players) for (let i = 1; i <= 3; i++) givePack(p.user_id, "mes", `${last}:${i}`);
      }
      const best = db
        .prepare("SELECT user_id, COUNT(*) AS n FROM vm_attacks WHERE won = 1 AND kind <> 'guiado' AND day >= ? AND day < ? AND user_id IS NOT NULL GROUP BY user_id ORDER BY n DESC LIMIT 1")
        .get(from, to) as { user_id: string; n: number } | undefined;
      setMeta(`trofeo:${last}`, JSON.stringify({ team: winner, user: best?.user_id ?? null, wins: best?.n ?? 0 }));
    });
  }
}

/** La hoja para el directo del lunes: lo de la semana pasada (10). */
export function mondaySheet() {
  const week = mondayOf(dayKey());
  const prev = new Date(Date.parse(week) - 7 * 864e5).toISOString().slice(0, 10);
  const teams = TEAM_IDS.map((t) => ({
    team: t,
    conquered: (db.prepare("SELECT COUNT(*) AS n FROM vm_log WHERE team = ? AND kind IN ('conquista', 'robo') AND at >= ? AND at < ?").get(t, prev, week) as { n: number }).n,
  })).sort((a, b) => b.conquered - a.conquered);
  const top = db
    .prepare(
      `SELECT u.name, COUNT(*) AS n FROM vm_attacks a JOIN users u ON u.id = a.user_id WHERE a.won = 1 AND a.kind <> 'guiado' AND a.day >= ? AND a.day < ?
       GROUP BY a.user_id ORDER BY n DESC LIMIT 3`,
    )
    .all(prev, week) as { name: string; n: number }[];
  const gifter = db
    .prepare("SELECT u.name, COUNT(*) AS n FROM vm_gifts g JOIN users u ON u.id = g.from_id WHERE g.day >= ? AND g.day < ? GROUP BY g.from_id ORDER BY n DESC LIMIT 1")
    .get(prev, week) as { name: string; n: number } | undefined;
  return { from: prev, to: week, teams, top, gifter: gifter ?? null };
}

// ---------- Ataques ----------

export function attacksToday(userId: string) {
  return (db.prepare("SELECT COUNT(*) AS n FROM vm_attacks WHERE user_id = ? AND day = ? AND kind <> 'guiado'").get(userId, dayKey()) as { n: number }).n;
}
/** Ataques de más de hoy: comprados en la tienda y ganados con Contraataque. */
export function extraToday(userId: string) {
  const r = db.prepare("SELECT bought, won FROM vm_extra WHERE user_id = ? AND day = ?").get(userId, dayKey()) as { bought: number; won: number } | undefined;
  return { bought: r?.bought ?? 0, won: r?.won ?? 0 };
}
export function addExtra(userId: string, col: "bought" | "won", n: number) {
  db.prepare(`INSERT INTO vm_extra (user_id, day, ${col}) VALUES (?, ?, ?) ON CONFLICT(user_id, day) DO UPDATE SET ${col} = ${col} + excluded.${col}`).run(userId, dayKey(), n);
}
export const attacksPerDay = (userId: string) => {
  const x = extraToday(userId);
  return ATTACKS_PER_DAY + pv(powersOf(userId), "extra") + x.bought + x.won;
};
/** Hasta cuándo tiene escudo un país (o null). */
export function shieldOf(country: string): string | null {
  const r = db.prepare("SELECT shield_until FROM vm_countries WHERE country = ? AND shield_until > datetime('now')").get(country) as { shield_until: string } | undefined;
  return r?.shield_until ?? null;
}
export function openRetos(userId: string) {
  return (db.prepare("SELECT COUNT(*) AS n FROM vm_attacks WHERE user_id = ? AND status = 'esperando'").get(userId) as { n: number }).n;
}

/** Empieza un ataque. Devuelve su id. */
export function startAttack(user: Who, countryId: string): string {
  if (user.role === "admin") throw new UserError("Los administradores no atacan: solo miran.");
  const team = ensureMember(user)!;
  const country = countryOf(countryId);
  if (!country || !country.g.length) throw new UserError("Ese país no existe.");
  if (CAPITALS.has(country.id)) throw new UserError("Las capitales no se pueden atacar.");
  return tx(() => {
    // Si tiene uno a medias, sigue con ese
    const playing = db.prepare("SELECT id FROM vm_attacks WHERE user_id = ? AND status = 'jugando'").get(user.id) as { id: string } | undefined;
    if (playing) return playing.id;
    const own = owners().get(country.id);
    if (own?.team === team) throw new UserError("Ese país ya es de tu equipo.");
    const shield = own ? shieldOf(country.id) : null;
    if (shield) {
      const left = Math.max(1, Math.round((Date.parse(shield.replace(" ", "T") + "Z") - Date.now()) / 36e5));
      throw new UserError(`🛡️ ${countryName(country.id)} tiene escudo: se podrá retar dentro de ${left === 1 ? "1 hora" : `${left} horas`}.`);
    }
    const first = !(db.prepare("SELECT 1 FROM vm_attacks WHERE user_id = ? LIMIT 1").get(user.id));
    let kind: "libre" | "reto" | "guiado" = own ? "reto" : "libre";
    if (first && !own) kind = "guiado";
    if (kind === "reto") requireUnlock(user, "retos");
    if (kind !== "guiado") {
      if (attacksToday(user.id) >= attacksPerDay(user.id)) throw new UserError("Ya has hecho tus ataques de hoy. Mañana, más.");
      if (kind === "reto" && openRetos(user.id) >= MAX_OPEN_RETOS) throw new UserError(`Ya tienes ${MAX_OPEN_RETOS} retos esperando respuesta. Espera a que terminen.`);
    }
    const qs = pickQuestions(user.id, kind === "guiado" ? 3 : QUESTIONS);
    const id = uid();
    db.prepare(
      "INSERT INTO vm_attacks (id, user_id, team, country, kind, day, questions, powers, defender_team) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
    ).run(id, user.id, team, country.id, kind, dayKey(), JSON.stringify(qs), JSON.stringify(powersOf(user.id)), own?.team ?? null);
    return id;
  });
}

type AttackRow = {
  id: string;
  user_id: string | null;
  team: TeamId;
  country: string;
  kind: "libre" | "reto" | "guiado";
  day: string;
  questions: string;
  powers: string;
  score: number | null;
  hits: number | null;
  status: "jugando" | "esperando" | "terminado";
  defender_team: TeamId | null;
  defender_id: string | null;
  defender_powers: string | null;
  deadline: string | null;
  def_by: string | null;
  def_score: number | null;
  def_hits: number | null;
  won: number | null;
  damage: number;
  effect: string | null;
  created_at: string;
  finished_at: string | null;
};

export function getAttack(id: unknown): AttackRow | null {
  if (typeof id !== "string") return null;
  return (db.prepare("SELECT * FROM vm_attacks WHERE id = ?").get(id) as AttackRow | undefined) ?? null;
}

/** Quién puede responder ahora en cada lado de un ataque. */
function canPlay(a: AttackRow, side: "a" | "d", user: Who): boolean {
  if (side === "a") return a.user_id === user.id && a.status === "jugando";
  if (a.status !== "esperando") return false;
  if (a.def_by) return a.def_by === user.id;
  if (a.defender_id === user.id) return true;
  // Rescate: un compañero del equipo dueño en las últimas 6 horas (o desde el principio con Vigía)
  if (teamOf(user.id) !== a.defender_team || a.user_id === user.id) return false;
  const lateNow = a.deadline ? parseSql(a.deadline) - Date.now() <= RESCUE_HOURS * 36e5 : false;
  return lateNow || pv(powersOf(user.id), "vigia") > 0 || !a.defender_id;
}

/** De qué lección sale una pregunta y si ese alumno ya la ha hecho. */
function lessonOf(userId: string, lessonId: string) {
  const l = db.prepare("SELECT l.title, EXISTS (SELECT 1 FROM lesson_progress p WHERE p.user_id = ? AND p.lesson_id = l.id) AS done FROM lessons l WHERE l.id = ?").get(userId, lessonId) as
    | { title: string; done: number }
    | undefined;
  return l ? { title: l.title, done: !!l.done } : null;
}

/** Las habilidades de quien juega ese lado (el atacante, las que llevaba al empezar; el defensor, las de ahora). */
function playPowers(a: AttackRow, side: "a" | "d", user: Who): Powers {
  return side === "a" ? (JSON.parse(a.powers || "{}") as Powers) : powersOf(user.id);
}
/** Tiempo de cada pregunta: 20 s, más lo que dé Reloj. */
const limitOf = (p: Powers) => QUESTION_MS + Math.min(MAX_EXTRA_MS, pv(p, "reloj") * 1000);
const removedOf = (r: { removed: string | null } | undefined) => (r?.removed ? (JSON.parse(r.removed) as number[]) : []);
/** Cuántas respuestas malas puede quitar aún en esta partida (Descarte). */
function cutsLeft(a: AttackRow, side: "a" | "d", p: Powers) {
  const used = (db.prepare("SELECT removed FROM vm_answers WHERE attack_id = ? AND side = ? AND removed IS NOT NULL").all(a.id, side) as { removed: string }[]).reduce(
    (n, r) => n + removedOf(r).length,
    0,
  );
  return Math.max(0, pv(p, "quitar") - used);
}

export type Step =
  | {
      done: false;
      idx: number;
      total: number;
      question: string;
      options: string[];
      msLeft: number;
      limit: number;
      score: number;
      /** Descarte: cuántas puede quitar aún y cuáles ya se han quitado en esta pregunta. */
      cuts: number;
      removed: number[];
      /** Remate: si es la última y vale más (1 = doble, 2 = triple). */
      bonus: number;
      /** De qué lección sale y si ya la has hecho. */
      lesson: { title: string; done: boolean } | null;
    }
  | { done: true; total: number; score: number; hits: number };

/** La pregunta que toca ahora. Apunta la hora en que se enseña; si ya se pasó de tiempo, cuenta como fallo y pasa a la siguiente. */
export function currentStep(user: Who, attackId: string, side: "a" | "d"): Step {
  return tx(() => {
    const a = getAttack(attackId);
    if (!a) throw new UserError("Ese ataque no existe.");
    if (side === "d" && a.status === "esperando" && !a.def_by && canPlay(a, "d", user))
      db.prepare("UPDATE vm_attacks SET def_by = ? WHERE id = ? AND def_by IS NULL").run(user.id, a.id);
    const fresh = getAttack(attackId)!;
    if (!canPlay(fresh, side, user)) {
      if (side === "d" && fresh.status === "esperando" && fresh.def_by && fresh.def_by !== user.id) throw new UserError("Ya lo está defendiendo un compañero de tu equipo.");
      if (fresh.status === "terminado") throw new UserError("Esta partida ya ha terminado.");
      throw new UserError("Esta partida ya no es tuya o ya ha terminado.");
    }
    const ids = JSON.parse(fresh.questions) as string[];
    const now = Date.now();
    const p = playPowers(fresh, side, user);
    const limit = limitOf(p);
    const rows = db.prepare("SELECT idx, shown_at, answered_at, points FROM vm_answers WHERE attack_id = ? AND side = ? ORDER BY idx").all(a.id, side) as {
      idx: number;
      shown_at: number;
      answered_at: number | null;
      points: number | null;
    }[];
    // Las que se quedaron sin responder a tiempo cuentan como fallo
    for (const r of rows)
      if (r.answered_at === null && now - r.shown_at > limit + GRACE_MS)
        db.prepare("UPDATE vm_answers SET answered_at = ?, choice = NULL, correct = 0, points = 0 WHERE attack_id = ? AND side = ? AND idx = ?").run(
          r.shown_at + limit,
          a.id,
          side,
          r.idx,
        );
    const after = db.prepare("SELECT idx, shown_at, answered_at, points, correct FROM vm_answers WHERE attack_id = ? AND side = ? ORDER BY idx").all(a.id, side) as {
      idx: number;
      shown_at: number;
      answered_at: number | null;
      points: number | null;
      correct: number | null;
    }[];
    const score = after.reduce((n, r) => n + (r.points ?? 0), 0);
    const open = after.find((r) => r.answered_at === null);
    let idx: number;
    let shown: number;
    if (open) {
      idx = open.idx;
      shown = open.shown_at;
    } else if (after.length < ids.length) {
      idx = after.length;
      shown = now;
      db.prepare("INSERT INTO vm_answers (attack_id, side, idx, user_id, question_id, shown_at) VALUES (?, ?, ?, ?, ?, ?)").run(a.id, side, idx, user.id, ids[idx], now);
    } else {
      // Remate: la última, si la aciertas, cuenta doble (o triple)
      const last = after[after.length - 1];
      const hits = after.filter((r) => r.correct).length + (last?.correct ? pv(p, "remate") : 0);
      finishSide(fresh, side, score, hits);
      return { done: true, total: ids.length, score, hits };
    }
    const q = questionById(ids[idx]) ?? replaceQuestion(a.id, side, idx, ids);
    if (!q) throw new UserError("Falta una pregunta. Avísanos.");
    const row = db.prepare("SELECT removed FROM vm_answers WHERE attack_id = ? AND side = ? AND idx = ?").get(a.id, side, idx) as { removed: string | null } | undefined;
    return {
      done: false,
      idx,
      total: ids.length,
      question: q.question,
      options: q.options,
      msLeft: Math.max(0, limit - (now - shown)),
      limit,
      score,
      cuts: cutsLeft(fresh, side, p),
      removed: removedOf(row),
      bonus: idx === ids.length - 1 ? pv(p, "remate") : 0,
      lesson: lessonOf(user.id, q.lesson_id),
    };
  });
}

export type Answer = { correct: boolean; right: number; points: number; explanation: string; late: boolean };

/** Responde la pregunta que toca. La segunda vez que llega la misma respuesta, se ignora y devuelve lo mismo. */
export function answerStep(user: Who, attackId: string, side: "a" | "d", idx: number, choice: number): Answer {
  return tx(() => {
    const a = getAttack(attackId);
    if (!a || !canPlay(a, side, user)) throw new UserError("Esta partida ya no es tuya o ya ha terminado.");
    const row = db.prepare("SELECT question_id, shown_at, answered_at, choice, correct, points FROM vm_answers WHERE attack_id = ? AND side = ? AND idx = ?").get(a.id, side, idx) as
      | { question_id: string; shown_at: number; answered_at: number | null; choice: number | null; correct: number | null; points: number | null }
      | undefined;
    if (!row) throw new UserError("Esa pregunta aún no ha salido.");
    const q = questionById(row.question_id);
    if (!q) {
      // La pregunta se borró mientras la respondía: no cuenta ni a favor ni en contra
      if (row.answered_at === null)
        db.prepare("UPDATE vm_answers SET answered_at = ?, choice = NULL, correct = 0, points = 0 WHERE attack_id = ? AND side = ? AND idx = ?").run(Date.now(), a.id, side, idx);
      return { correct: false, right: -1, points: 0, explanation: "", late: false };
    }
    if (row.answered_at !== null)
      return { correct: !!row.correct, right: q.correct, points: row.points ?? 0, explanation: q.explanation, late: row.choice === null };
    const now = Date.now();
    const ms = now - row.shown_at;
    const p = playPowers(a, side, user);
    const late = ms > limitOf(p) + GRACE_MS;
    const ok = !late && Number.isInteger(choice) && choice === q.correct;
    const lastQ = idx === (JSON.parse(a.questions) as string[]).length - 1;
    const points = questionPoints(ok, Math.min(ms, QUESTION_MS)) * (ok && lastQ ? 1 + pv(p, "remate") : 1);
    db.prepare("UPDATE vm_answers SET answered_at = ?, choice = ?, correct = ?, points = ? WHERE attack_id = ? AND side = ? AND idx = ?").run(
      now,
      late ? null : choice,
      ok ? 1 : 0,
      points,
      a.id,
      side,
      idx,
    );
    return { correct: ok, right: q.correct, points, explanation: q.explanation, late };
  });
}

/** Descarte: quita una respuesta mala de la pregunta que toca. Devuelve las quitadas y cuántas quedan. */
export function cutOption(user: Who, attackId: string, side: "a" | "d", idx: number) {
  return tx(() => {
    const a = getAttack(attackId);
    if (!a || !canPlay(a, side, user)) throw new UserError("Esta partida ya no es tuya o ya ha terminado.");
    const row = db.prepare("SELECT question_id, shown_at, answered_at, removed FROM vm_answers WHERE attack_id = ? AND side = ? AND idx = ?").get(a.id, side, idx) as
      | { question_id: string; shown_at: number; answered_at: number | null; removed: string | null }
      | undefined;
    if (!row || row.answered_at !== null) throw new UserError("Esa pregunta ya está respondida.");
    const p = playPowers(a, side, user);
    if (Date.now() - row.shown_at > limitOf(p)) throw new UserError("Se acabó el tiempo.");
    if (cutsLeft(a, side, p) <= 0) throw new UserError(pv(p, "quitar") ? "Ya has usado tus descartes de esta partida." : "Necesitas un personaje con Descarte.");
    const q = questionById(row.question_id);
    if (!q) throw new UserError("Esa pregunta ya no existe.");
    const removed = removedOf(row);
    const wrong = q.options.map((_, i) => i).filter((i) => i !== q.correct && !removed.includes(i));
    if (wrong.length <= 1) throw new UserError("Ya solo quedan dos respuestas.");
    removed.push(wrong[randomInt(wrong.length)]);
    db.prepare("UPDATE vm_answers SET removed = ? WHERE attack_id = ? AND side = ? AND idx = ?").run(JSON.stringify(removed), a.id, side, idx);
    return { removed, cuts: cutsLeft(a, side, p) };
  });
}

function damageOf(a: AttackRow): number {
  const p = JSON.parse(a.powers || "{}") as Powers;
  let d = 1 + pv(p, "golpe");
  if (a.user_id) {
    const winsToday = (
      db.prepare("SELECT COUNT(*) AS n FROM vm_attacks WHERE user_id = ? AND day = ? AND won = 1 AND id <> ?").get(a.user_id, a.day, a.id) as { n: number }
    ).n;
    if (winsToday === 0) d += pv(p, "doble");
  }
  const lost = db
    .prepare("SELECT 1 FROM vm_log WHERE country = ? AND from_team = ? AND at >= datetime('now', ?)")
    .get(a.country, a.team, `-${REVENGE_HOURS} hours`);
  if (lost) d += pv(p, "revancha");
  return Math.min(MAX_DAMAGE, d);
}

/** Premios personales de una victoria o una derrota (4.6). */
function prize(userId: string | null, won: boolean, ref: string, powers: Powers, what: string) {
  if (!userId) return;
  const rank = rankOf(userId);
  if (!won) return coins(userId, scaled(PRIZE.lose, rank), `lose:${ref}`, `Has participado: ${what}`);
  givePack(userId, "victoria", ref);
  coins(userId, scaled(PRIZE.win, rank) + pv(powers, "botin"), `win:${ref}`, `Victoria: ${what}`);
  // Equipo: cada compañero que ha jugado hoy recibe monedas (como mucho 20 al día por persona)
  const eq = pv(powers, "equipo");
  const team = teamOf(userId);
  if (!eq || !team) return;
  const mates = db
    .prepare(`SELECT DISTINCT a.user_id FROM vm_attacks a JOIN vm_members m ON m.user_id = a.user_id WHERE m.team = ? AND a.day = ? AND a.user_id <> ?`)
    .all(team, dayKey(), userId) as { user_id: string }[];
  for (const m of mates) {
    const got = (
      db.prepare("SELECT COALESCE(SUM(amount), 0) AS n FROM coin_ledger WHERE user_id = ? AND kind = 'mundo' AND ref LIKE ?").get(m.user_id, `eq:${dayKey()}:%`) as {
        n: number;
      }
    ).n;
    const give = Math.min(eq, 20 - got);
    if (give > 0) coins(m.user_id, give, `eq:${dayKey()}:${ref}`, "Un compañero ha ganado");
  }
}

/** El país cambia de dueño: empieza con la mitad de su defensa y se borra el avance de los demás. */
function conquer(countryId: string, team: TeamId, from: TeamId | null, byUser: string | null) {
  const c = BY_ID.get(countryId)!;
  db.prepare(
    "INSERT INTO vm_countries (country, team, defense, since) VALUES (?, ?, ?, datetime('now')) ON CONFLICT(country) DO UPDATE SET team = excluded.team, defense = excluded.defense, since = excluded.since",
  ).run(countryId, team, startDefense(countryId, c.t, scaleNow()));
  db.prepare("DELETE FROM vm_progress WHERE country = ?").run(countryId);
  db.prepare("INSERT INTO vm_log (kind, country, team, from_team, user_id) VALUES (?, ?, ?, ?, ?)").run(from ? "robo" : "conquista", countryId, team, from, byUser);
  if (byUser) coins(byUser, scaled(PRIZE.conquer, rankOf(byUser)), `final:${countryId}:${Date.now()}`, `Golpe final: ${c.name}`);
  noticeTeam(team, `win:${countryId}:${Date.now()}`, "🎉", `Habéis conquistado ${c.name}`);
  if (from) noticeTeam(from, `lost:${countryId}:${Date.now()}`, "🔴", `El equipo ${TEAMS[team].name.toLowerCase()} os ha quitado ${c.name}`);
  // Se abre la tienda a quien ganó algún ataque en este país
  const helpers = db.prepare("SELECT DISTINCT user_id FROM vm_attacks WHERE country = ? AND team = ? AND won = 1 AND user_id IS NOT NULL").all(countryId, team) as {
    user_id: string;
  }[];
  for (const h of helpers) db.prepare("INSERT OR IGNORE INTO vm_unlocks (user_id, code) VALUES (?, 'tienda')").run(h.user_id);
}

/** Elige quién defiende: activo, no en su primera semana y con menos de 3 defensas pendientes (4.4). */
function pickDefender(team: TeamId, exclude: string | null): string | null {
  const rows = db
    .prepare(
      `SELECT m.user_id, (SELECT COUNT(*) FROM vm_attacks a WHERE a.defender_id = m.user_id AND a.status = 'esperando') AS pending, u.created_at
       FROM vm_members m JOIN users u ON u.id = m.user_id
       WHERE m.team = ? AND u.last_seen_at >= ? AND u.created_at <= ? AND m.user_id <> ?`,
    )
    .all(team, activeSince(), sql(Date.now() - NEW_DAYS * 864e5), exclude ?? "") as { user_id: string; pending: number }[];
  const ok = rows.filter((r) => r.pending < MAX_PENDING_DEFENSES);
  if (!ok.length) return null;
  const min = Math.min(...ok.map((r) => r.pending));
  const pool = ok.filter((r) => r.pending === min);
  return pool[randomInt(pool.length)].user_id;
}

/** Termina un lado de la partida. */
function finishSide(a: AttackRow, side: "a" | "d", score: number, hits: number) {
  const what = countryName(a.country);
  if (side === "d") {
    if (a.status !== "esperando") return;
    db.prepare("UPDATE vm_attacks SET def_score = ?, def_hits = ? WHERE id = ?").run(score, hits, a.id);
    return finishReto(a.id, false);
  }
  if (a.status !== "jugando") return;
  db.prepare("UPDATE vm_attacks SET score = ?, hits = ? WHERE id = ?").run(score, hits, a.id);
  const need = a.user_id && isNewbie(a.user_id) ? WIN_FREE_NEW : WIN_FREE;
  const own = owners().get(a.country);
  const powers = JSON.parse(a.powers || "{}") as Powers;

  if (a.kind === "guiado" || a.kind === "libre") {
    // Si mientras jugabas otro equipo se ha quedado el país, cuenta como reto sin defensor
    const won = a.kind === "guiado" || hits >= need;
    let effect = won ? "" : `Hacen falta ${need} aciertos para ganar en un país libre`;
    let damage = 0;
    if (won && !own) {
      damage = damageOf(a);
      const max = maxDef(a.country, BY_ID.get(a.country)!.t, scaleNow());
      db.prepare("INSERT INTO vm_progress (country, team, points) VALUES (?, ?, ?) ON CONFLICT(country, team) DO UPDATE SET points = points + excluded.points").run(
        a.country,
        a.team,
        damage,
      );
      const pts = (db.prepare("SELECT points FROM vm_progress WHERE country = ? AND team = ?").get(a.country, a.team) as { points: number }).points;
      db.prepare("UPDATE vm_attacks SET won = 1 WHERE id = ?").run(a.id); // antes de conquistar, para que cuente como ayudante
      if (pts >= max) {
        conquer(a.country, a.team, null, a.user_id);
        effect = `¡${what} es vuestro!`;
      } else effect = `${what}: tu equipo lleva ${pts} de ${max} victorias. ${max - pts === 1 ? "Falta 1" : `Faltan ${max - pts}`} para que sea vuestro`;
    } else if (won && own) effect = "El país ya tenía dueño: no cambia nada en el mapa";
    db.prepare("UPDATE vm_attacks SET status = 'terminado', won = ?, damage = ?, effect = ?, finished_at = datetime('now') WHERE id = ?").run(
      won ? 1 : 0,
      damage,
      effect,
      a.id,
    );
    prize(a.user_id, won, a.id, powers, what);
    return;
  }

  // Reto: si el país ya no es de quien era, se cierra sin efecto en el mapa
  if (!own || own.team !== a.defender_team || own.team === a.team) {
    db.prepare("UPDATE vm_attacks SET status = 'terminado', won = ?, effect = ?, finished_at = datetime('now') WHERE id = ?").run(
      hits >= need ? 1 : 0,
      "El país cambió de dueño mientras jugabas: no cambia nada en el mapa",
      a.id,
    );
    prize(a.user_id, hits >= need, a.id, powers, what);
    return;
  }
  const defender = pickDefender(a.defender_team!, a.user_id);
  if (!defender) {
    // Nadie puede defender: se juega como un país libre
    const won = hits >= need;
    db.prepare("UPDATE vm_attacks SET won = ? WHERE id = ?").run(won ? 1 : 0, a.id);
    applyReto({ ...a, won: won ? 1 : 0 }, won, null);
    return;
  }
  const dp = powersOf(defender);
  const hours = Math.max(DEFEND_HOURS, pv(dp, "tiempo"));
  const deadline = sql(Date.now() + hours * 36e5);
  db.prepare("UPDATE vm_attacks SET status = 'esperando', defender_id = ?, defender_powers = ?, deadline = ? WHERE id = ?").run(defender, JSON.stringify(dp), deadline, a.id);
  const attacker = a.user_id ? ((db.prepare("SELECT name FROM users WHERE id = ?").get(a.user_id) as { name: string } | undefined)?.name ?? "Alguien") : "Alguien";
  notice(defender, `def:${a.id}`, "⚔️", `${attacker} ataca ${what}. Tienes ${hours} h para defenderlo`, "", `/juego/defender/${a.id}`);
}

/** Termina un reto: responde el defensor o se acaba el tiempo. */
function finishReto(id: string, timeout: boolean) {
  const a = getAttack(id);
  if (!a || a.status !== "esperando") return;
  let defScore = timeout ? null : a.def_score;
  if (timeout && a.def_by) {
    // Empezó a defender pero no llegó a cerrar la partida: cuenta lo que respondió
    const r = db
      .prepare("SELECT COUNT(*) AS n, COALESCE(SUM(points), 0) AS pts, COALESCE(SUM(correct), 0) AS hits FROM vm_answers WHERE attack_id = ? AND side = 'd' AND answered_at IS NOT NULL")
      .get(a.id) as { n: number; pts: number; hits: number };
    if (r.n > 0) {
      defScore = r.pts;
      db.prepare("UPDATE vm_attacks SET def_score = ?, def_hits = ? WHERE id = ?").run(r.pts, r.hits, a.id);
    }
  }
  // Gana el que tenga más puntos; si empatan, el defensor; si nadie responde a tiempo, el atacante
  const defended = defScore !== null;
  const won = defended ? (a.score ?? 0) > (defScore ?? 0) : true;
  db.prepare("UPDATE vm_attacks SET won = ? WHERE id = ?").run(won ? 1 : 0, a.id);
  applyReto({ ...a, won: won ? 1 : 0 }, won, defended ? a.def_by : null);
}

function applyReto(a: AttackRow, won: boolean, defenderUser: string | null) {
  const what = countryName(a.country);
  const own = owners().get(a.country);
  const powers = JSON.parse(a.powers || "{}") as Powers;
  let effect = "";
  let damage = 0;
  if (!own || own.team !== a.defender_team) effect = "El país cambió de dueño: no cambia nada en el mapa";
  else if (won) {
    damage = damageOf(a);
    const left = Math.min(own.defense ?? 0, maxDef(a.country, BY_ID.get(a.country)!.t, scaleNow())) - damage;
    if (left <= 0) {
      conquer(a.country, a.team, own.team, a.user_id);
      effect = `¡Habéis robado ${what}!`;
    } else {
      db.prepare("UPDATE vm_countries SET defense = ? WHERE country = ?").run(left, a.country);
      effect = `${what}: ahora ${left === 1 ? "falta 1 victoria" : `faltan ${left} victorias`} para quitárselo`;
    }
  } else {
    const dp = defenderUser ? powersOf(defenderUser) : {};
    const wall = pv(dp, "muralla");
    const max = maxDef(a.country, BY_ID.get(a.country)!.t, scaleNow());
    if (wall) db.prepare("UPDATE vm_countries SET defense = MIN(?, defense + ?) WHERE country = ?").run(max, wall, a.country);
    effect = wall ? `${what} resiste y ahora hacen falta ${wall === 1 ? "1 victoria más" : `${wall} victorias más`} para quitárselo` : `${what} resiste`;
    // Escudo: nadie puede retar el país durante unas horas
    const shield = pv(dp, "escudo");
    if (shield) {
      db.prepare("UPDATE vm_countries SET shield_until = datetime('now', ?) WHERE country = ?").run(`+${shield} hours`, a.country);
      effect += ` · 🛡️ escudo ${shield} h`;
    }
    // Contraataque: ataques de más hoy para devolverla
    const back = pv(dp, "contra");
    if (back && defenderUser) {
      addExtra(defenderUser, "won", back);
      notice(defenderUser, `contra:${a.id}`, "↩️", `¡Contraataque! Tienes ${back === 1 ? "un ataque más" : `${back} ataques más`} hoy`, `Devuélvesela al equipo ${TEAMS[a.team].name}.`, "/juego");
    }
    if (defenderUser) db.prepare("INSERT INTO vm_log (kind, country, team, from_team, user_id) VALUES ('defensa', ?, ?, ?, ?)").run(a.country, a.defender_team, a.team, defenderUser);
  }
  if (won && a.user_id && own && own.team === a.defender_team) effect += pique(a, powers, defenderUser ?? a.defender_id, what);
  db.prepare("UPDATE vm_attacks SET status = 'terminado', damage = ?, effect = ?, finished_at = datetime('now') WHERE id = ?").run(damage, effect, a.id);
  prize(a.user_id, won, a.id, powers, what);
  if (defenderUser) prize(defenderUser, !won, `${a.id}:d`, powersOf(defenderUser), `defensa de ${what}`);
  if (a.user_id)
    notice(a.user_id, `res:${a.id}`, won ? "🏆" : "🛡️", won ? `Has ganado tu reto en ${what}` : `Te han defendido ${what}`, effect, `/juego/ataque/${a.id}`);
}

/** Habilidades de pique del que gana un reto (Ladrón y Burla). Devuelve lo que se añade al resultado. */
function pique(a: AttackRow, powers: Powers, victim: string | null, what: string): string {
  let out = "";
  const name = (id: string | null) => (id ? ((db.prepare("SELECT name FROM users WHERE id = ?").get(id) as { name: string } | undefined)?.name ?? "Alguien") : "Alguien");
  const steal = pv(powers, "ladron");
  if (steal && victim && a.user_id) {
    const take = Math.min(steal, Math.max(0, balanceOf(victim)));
    if (take > 0) {
      db.prepare("INSERT OR IGNORE INTO coin_ledger (user_id, amount, kind, ref, note) VALUES (?, ?, 'mundo', ?, ?)").run(victim, -take, `robo:${a.id}`, `Te han robado en ${what}`.slice(0, 120));
      coins(a.user_id, take, `robado:${a.id}`, `Robo en ${what}`);
      notice(victim, `robo:${a.id}`, "🦹", `${name(a.user_id)} te ha robado ${take} monedas`, `Ha ganado el reto en ${what}. ¡Devuélvesela!`, "/juego");
      out += ` · 🦹 ${take} monedas robadas`;
    }
  }
  const mock = pv(powers, "burla");
  if (mock && a.user_id && a.defender_team) {
    coins(a.user_id, mock, `burla:${a.id}`, `Burla en ${what}`);
    const who = name(a.user_id);
    const LINES = [`¿Eso era una defensa?`, `Gracias por ${what}, lo cuidaremos bien.`, `Os espero en la próxima.`, `Demasiado fácil.`, `Estudiad un poquito más 😉`];
    noticeTeam(a.defender_team, `burla:${a.id}`, "😜", `${who}: «${LINES[randomInt(LINES.length)]}»`, `Ha ganado el reto en ${what}. ¿Os vais a dejar?`, "/juego");
    out += ` · 😜 burla enviada`;
  }
  return out;
}

/** Resumen de un ataque para la pantalla de resultado. */
export function attackSummary(a: AttackRow) {
  const names = db.prepare("SELECT id, name FROM users WHERE id IN (?, ?, ?)").all(a.user_id ?? "", a.defender_id ?? "", a.def_by ?? "") as { id: string; name: string }[];
  const n = new Map(names.map((r) => [r.id, r.name]));
  return {
    id: a.id,
    country: a.country,
    countryName: countryName(a.country),
    kind: a.kind,
    status: a.status,
    team: a.team,
    defenderTeam: a.defender_team,
    attacker: a.user_id ? (n.get(a.user_id) ?? null) : null,
    defender: a.def_by ? (n.get(a.def_by) ?? null) : a.defender_id ? (n.get(a.defender_id) ?? null) : null,
    score: a.score,
    hits: a.hits,
    defScore: a.def_score,
    defHits: a.def_hits,
    won: a.won === null ? null : !!a.won,
    damage: a.damage,
    effect: a.effect,
    deadline: a.deadline,
    total: (JSON.parse(a.questions) as string[]).length,
  };
}
export type AttackSummary = ReturnType<typeof attackSummary>;

/** Retos que tiene que defender (o rescatar) un usuario. */
export function myDefenses(user: Who) {
  const team = teamOf(user.id);
  if (!team) return [];
  const rows = db
    .prepare("SELECT * FROM vm_attacks WHERE status = 'esperando' AND defender_team = ? AND (def_by IS NULL OR def_by = ?) ORDER BY deadline")
    .all(team, user.id) as AttackRow[];
  return rows.filter((a) => canPlay(a, "d", user)).map(attackSummary);
}

export function myRecent(userId: string, limit = 6) {
  return (db.prepare("SELECT * FROM vm_attacks WHERE user_id = ? AND status <> 'jugando' ORDER BY created_at DESC LIMIT ?").all(userId, limit) as AttackRow[]).map(attackSummary);
}

export { ABILITIES };
