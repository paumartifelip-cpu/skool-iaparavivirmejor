#!/usr/bin/env node
// Pasa todos los datos de la base antigua (storage/app.db, SQLite) a Postgres (Supabase).
//
//   DATABASE_URL="postgres://…" node scripts/migrate-to-postgres.mjs            → pasa los datos
//   DATABASE_URL="postgres://…" node scripts/migrate-to-postgres.mjs --dry-run  → solo comprueba, no escribe nada
//
// Seguro: todo va en una sola transacción (si algo falla, no queda nada a medias), se niega a escribir
// en una base que ya tenga alumnos y al final compara cuántas filas hay en cada tabla.
// Usa la conexión de Supabase del puerto 5432 («Session pooler» o «Direct connection»), NO la del 6543 («Transaction»).
import { DatabaseSync } from "node:sqlite";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { LOCKDOWN_SQL, SCHEMA_SQL, SCHEMA_VERSION } from "../src/lib/core/db-schema.ts";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(path.join(root, "package.json"));
const pg = require("postgres");
const postgres = pg.default ?? pg;

const dry = process.argv.includes("--dry-run");
const source = process.env.SQLITE_PATH || path.join(root, "storage", "app.db");
const url = process.env.DATABASE_URL;
if (!url) {
  console.error("Falta DATABASE_URL (la dirección de Postgres). Mira docs/despliegue.md.");
  process.exit(1);
}
const local = /@(localhost|127\.0\.0\.1)[:/]/.test(url);
const sql = postgres(url, { max: 1, prepare: false, ssl: local ? false : "require", onnotice: () => {}, connection: { TimeZone: "UTC" } });
const lite = new DatabaseSync(source, { readOnly: true });

// Tablas viejas que ya no usa la web
const SKIP = new Set(["once_lineups", "once_matches", "sqlite_sequence"]);

const tables = lite
  .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY rowid")
  .all()
  .map((r) => r.name)
  .filter((t) => !SKIP.has(t));

// Filas que apuntan a algo que ya no existe (no deberían quedar, pero se avisa y no se copian)
const orphans = new Map();
for (const r of lite.prepare("PRAGMA foreign_key_check").all()) {
  if (!orphans.has(r.table)) orphans.set(r.table, new Set());
  orphans.get(r.table).add(r.rowid);
}
for (const [t, ids] of orphans) console.warn(`⚠️  ${t}: ${ids.size} fila(s) apuntan a algo que ya no existe; no se copian.`);

try {
  await sql.begin(async (tx) => {
    await tx.unsafe(SCHEMA_SQL);
    await tx.unsafe(LOCKDOWN_SQL);
    const [{ n: users }] = await tx.unsafe("SELECT COUNT(*)::int AS n FROM users");
    if (users > 0 && !process.argv.includes("--force")) {
      throw new Error(`La base de destino ya tiene ${users} usuario(s). No escribo encima (si de verdad quieres, añade --force).`);
    }
    // Las referencias se comprueban al final (así el orden de las tablas da igual)
    await tx.unsafe("SET CONSTRAINTS ALL DEFERRED");

    const report = [];
    for (const t of tables) {
      const cols = (await tx.unsafe("SELECT column_name, data_type FROM information_schema.columns WHERE table_schema = 'public' AND table_name = $1", [t])).map(
        (c) => [c.column_name, c.data_type],
      );
      if (!cols.length) {
        console.warn(`⚠️  ${t}: no existe en Postgres; se salta.`);
        continue;
      }
      const target = new Map(cols);
      const liteCols = lite.prepare(`PRAGMA table_info(${t})`).all().map((c) => c.name).filter((c) => target.has(c));
      const bad = orphans.get(t);
      const rows = lite.prepare(`SELECT rowid AS __rowid, ${liteCols.map((c) => `"${c}"`).join(", ")} FROM "${t}"`).all();
      const keep = rows.filter((r) => !bad?.has(r.__rowid));
      // Postgres es estricto con los tipos: un número guardado como texto en una columna numérica se convierte
      const isNum = (c) => ["bigint", "integer", "double precision", "numeric"].includes(target.get(c));
      const values = keep.map((r) =>
        liteCols.map((c) => {
          const v = r[c];
          if (v === null || v === undefined) return null;
          if (typeof v === "bigint") return Number(v);
          if (isNum(c) && typeof v === "string") {
            const n = Number(v);
            if (!Number.isFinite(n)) throw new Error(`${t}.${c}: «${v}» no es un número`);
            return n;
          }
          if (v instanceof Uint8Array) return Buffer.from(v);
          return v;
        }),
      );
      // Por tandas (Postgres admite como mucho 65 535 valores por sentencia)
      const per = Math.max(1, Math.floor(60000 / Math.max(1, liteCols.length)));
      for (let i = 0; i < values.length; i += per) {
        const chunk = values.slice(i, i + per);
        const params = chunk.flat();
        let k = 0;
        const tuples = chunk.map((row) => `(${row.map(() => `$${++k}`).join(", ")})`).join(", ");
        await tx.unsafe(`INSERT INTO "${t}" (${liteCols.map((c) => `"${c}"`).join(", ")}) VALUES ${tuples}`, params);
      }
      report.push([t, rows.length, keep.length]);
    }

    // Los contadores automáticos (id 1, 2, 3…) siguen desde el último número copiado
    const idents = await tx.unsafe(
      "SELECT table_name FROM information_schema.columns WHERE table_schema = 'public' AND column_name = 'id' AND is_identity = 'YES'",
    );
    for (const { table_name } of idents) {
      await tx.unsafe(
        `SELECT setval(pg_get_serial_sequence('"${table_name}"', 'id'), COALESCE((SELECT MAX(id) FROM "${table_name}"), 1), (SELECT MAX(id) FROM "${table_name}") IS NOT NULL)`,
      );
    }

    // Comprobación final: mismas filas en cada tabla
    let ok = true;
    for (const [t, , expected] of report) {
      const [{ n }] = await tx.unsafe(`SELECT COUNT(*)::int AS n FROM "${t}"`);
      if (users > 0 ? n < expected : n !== expected) {
        ok = false;
        console.error(`❌ ${t}: esperaba ${expected}, hay ${n}`);
      }
    }
    await tx.unsafe("SET CONSTRAINTS ALL IMMEDIATE"); // aquí salta si alguna referencia no cuadra
    await tx.unsafe(
      "INSERT INTO app_meta (key, value) VALUES ('schema_version', $1) ON CONFLICT (key) DO UPDATE SET value = excluded.value",
      [String(SCHEMA_VERSION)],
    );
    console.table(report.filter(([, n]) => n > 0).map(([tabla, filas, copiadas]) => ({ tabla, filas, copiadas })));
    if (!ok) throw new Error("Los números no cuadran: no se guarda nada.");
    if (dry) throw new Error("__dry__");
  });
  console.log("✅ Datos copiados a Postgres. Ya puedes arrancar la web con esta DATABASE_URL.");
} catch (e) {
  if (e.message === "__dry__") console.log("✅ Prueba correcta: todo cabe en Postgres. No se ha guardado nada (--dry-run).");
  else {
    console.error("❌ No se ha copiado nada:", e.message);
    process.exitCode = 1;
  }
} finally {
  await sql.end();
  lite.close();
}
