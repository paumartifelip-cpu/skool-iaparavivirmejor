// Herramientas compartidas por las copias de seguridad (backup.mjs y restore.mjs).
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(path.join(process.cwd(), "package.json"));
const pg = require("postgres");
const postgres = pg.default ?? pg;

/** Conexión a la base de datos de DATABASE_URL (de la terminal o de .env.local). */
export function connect() {
  if (!process.env.DATABASE_URL && fs.existsSync(".env.local")) process.loadEnvFile(".env.local");
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error("❌ Falta DATABASE_URL (la dirección de la base de datos). Mira docs/despliegue.md.");
    process.exit(1);
  }
  const local = /@(localhost|127\.0\.0\.1)[:/]/.test(url);
  return postgres(url, {
    max: 1,
    prepare: false,
    ssl: local ? false : "require",
    onnotice: () => {},
    connection: { TimeZone: "UTC", application_name: "escuela-copias" },
    types: { int8: { to: 20, from: [20, 1700], serialize: String, parse: Number } },
  });
}

async function tableNames(sql) {
  const rows = await sql.unsafe(
    "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE' ORDER BY table_name",
  );
  return rows.map((r) => r.table_name);
}

/** Todas las tablas con todas sus filas, leídas de una vez (una foto coherente de la base). */
export async function dumpAll(sql) {
  return sql.begin("ISOLATION LEVEL REPEATABLE READ READ ONLY", async (tx) => {
    const tables = {};
    for (const t of await tableNames(tx)) {
      const cols = (await tx.unsafe("SELECT column_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = $1 ORDER BY ordinal_position", [t])).map(
        (c) => c.column_name,
      );
      const rows = await tx.unsafe(`SELECT ${cols.map((c) => `"${c}"`).join(", ")} FROM "${t}"`).values();
      tables[t] = { columns: cols, rows };
    }
    const [{ v } = { v: null }] = tables.app_meta ? await tx.unsafe("SELECT value AS v FROM app_meta WHERE key = 'schema_version'") : [];
    return { format: "escuela-pg-1", at: new Date().toISOString(), schema_version: v, users: tables.users?.rows.length ?? 0, tables };
  });
}

/** Sustituye TODO el contenido de la base por el de la copia (en una sola transacción: o todo o nada). */
export async function loadAll(sql, dump, { SCHEMA_SQL, LOCKDOWN_SQL }) {
  if (dump.format !== "escuela-pg-1") throw new Error("Este archivo no es una copia de la escuela");
  await sql.begin(async (tx) => {
    await tx.unsafe(SCHEMA_SQL);
    await tx.unsafe(LOCKDOWN_SQL);
    const existing = await tableNames(tx);
    await tx.unsafe(`TRUNCATE ${existing.map((t) => `"${t}"`).join(", ")} RESTART IDENTITY`);
    await tx.unsafe("SET CONSTRAINTS ALL DEFERRED");
    const cols = await tx.unsafe("SELECT table_name, column_name FROM information_schema.columns WHERE table_schema = 'public'");
    const has = new Set(cols.map((c) => `${c.table_name}.${c.column_name}`));
    for (const [t, saved] of Object.entries(dump.tables)) {
      if (!existing.includes(t)) {
        console.warn(`⚠️  ${t}: ya no existe en la base; se salta.`);
        continue;
      }
      // Una columna que la web ya no usa (la copia es de antes de quitarla) no puede impedir recuperar todo lo demás
      const keep = saved.columns.map((c, i) => (has.has(`${t}.${c}`) ? i : -1)).filter((i) => i >= 0);
      const gone = saved.columns.filter((c) => !has.has(`${t}.${c}`));
      if (gone.length) console.warn(`⚠️  ${t}: ${gone.join(", ")} ya no existe en la base; se salta.`);
      const columns = keep.map((i) => saved.columns[i]);
      const rows = gone.length ? saved.rows.map((r) => keep.map((i) => r[i])) : saved.rows;
      const per = Math.max(1, Math.floor(60000 / Math.max(1, columns.length)));
      for (let i = 0; i < rows.length; i += per) {
        const chunk = rows.slice(i, i + per);
        let k = 0;
        const tuples = chunk.map((r) => `(${r.map(() => `$${++k}`).join(", ")})`).join(", ");
        await tx.unsafe(`INSERT INTO "${t}" (${columns.map((c) => `"${c}"`).join(", ")}) OVERRIDING SYSTEM VALUE VALUES ${tuples}`, chunk.flat());
      }
      const [{ n }] = await tx.unsafe(`SELECT COUNT(*)::int AS n FROM "${t}"`);
      if (n !== rows.length) throw new Error(`${t}: esperaba ${rows.length} filas y hay ${n}`);
    }
    // Los contadores automáticos siguen desde el último número
    const idents = await tx.unsafe(
      "SELECT table_name FROM information_schema.columns WHERE table_schema = 'public' AND column_name = 'id' AND is_identity = 'YES'",
    );
    for (const { table_name } of idents) {
      await tx.unsafe(
        `SELECT setval(pg_get_serial_sequence('"${table_name}"', 'id'), COALESCE((SELECT MAX(id) FROM "${table_name}"), 1), (SELECT MAX(id) FROM "${table_name}") IS NOT NULL)`,
      );
    }
    await tx.unsafe("SET CONSTRAINTS ALL IMMEDIATE");
  });
}
