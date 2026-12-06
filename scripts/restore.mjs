// Vuelve a una copia de seguridad de la base de datos (Postgres / Supabase).
// Uso: npm run restore                                        → lista las copias
//      npm run restore -- escuela-2026-12-03-181400.json.gz      → comprueba esa copia
//      npm run restore -- escuela-2026-12-03-181400.json.gz --si → la restaura
// Antes de restaurar se hace una copia de cómo está ahora (por si te equivocas de copia).
// Todo va en una sola transacción: si algo falla, la base se queda como estaba.
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { spawnSync } from "node:child_process";
import { LOCKDOWN_SQL, SCHEMA_SQL } from "../src/lib/core/db-schema.ts";
import { connect, loadAll } from "./pg-tools.mjs";

const dir = path.join(process.cwd(), "storage", "backups");
const [name, confirm] = process.argv.slice(2);
const list = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => /^escuela-.*\.json\.gz$/.test(f)).sort().reverse() : [];

if (!name) {
  console.log(list.length ? "Copias disponibles (la más nueva primero):\n" + list.map((f) => "  " + f).join("\n") : "No hay copias en storage/backups.");
  console.log("\nPara restaurar: npm run restore -- <nombre> --si");
  process.exit(0);
}
const file = fs.existsSync(name) ? name : path.join(dir, name);
if (!fs.existsSync(file)) {
  console.error(`❌ No encuentro ${name}`);
  process.exit(1);
}
let dump;
try {
  dump = JSON.parse(zlib.gunzipSync(fs.readFileSync(file)).toString("utf8"));
  if (dump.format !== "escuela-pg-1") throw new Error();
} catch {
  console.error("❌ Esa copia está dañada o no es de la escuela; elige otra.");
  process.exit(1);
}
const total = Object.values(dump.tables).reduce((n, t) => n + t.rows.length, 0);
if (confirm !== "--si") {
  console.log(`La copia ${path.basename(file)} está bien: ${dump.users} miembros, ${total} filas, del ${dump.at}. Añade --si para restaurarla.`);
  process.exit(0);
}

console.log("1/2 Copia de cómo está ahora la base (por si acaso)…");
const before = spawnSync(process.execPath, [path.join("scripts", "backup.mjs")], { stdio: "inherit", env: { ...process.env, KEEP_ALL_BACKUPS: "1" } });
if (before.status !== 0) {
  console.error("❌ No se pudo hacer la copia previa; no restauro nada.");
  process.exit(1);
}
console.log("2/2 Restaurando…");
const sql = connect();
try {
  await loadAll(sql, dump, { SCHEMA_SQL, LOCKDOWN_SQL });
  console.log(`✅ Restaurada ${path.basename(file)} (${dump.users} miembros). Las sesiones abiertas de esa copia vuelven a valer.`);
} catch (e) {
  console.error("❌ No se ha restaurado nada (la base sigue como estaba):", e.message);
  process.exitCode = 1;
} finally {
  await sql.end();
}
