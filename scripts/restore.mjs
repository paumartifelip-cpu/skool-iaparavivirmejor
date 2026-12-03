// Vuelve a una copia de seguridad. ANTES: apaga la web (pm2 stop / Ctrl+C).
// Uso: npm run restore                      → lista las copias
//      npm run restore -- app-2026-12-03-1814.db --si   → la restaura
// La base de datos actual no se borra: se guarda como storage/app-antes-de-restaurar-<fecha>.db
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";

const storage = path.join(process.cwd(), "storage");
const dir = path.join(storage, "backups");
const [name, confirm] = process.argv.slice(2);
const list = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => /^app-.*\.db$/.test(f)).sort().reverse() : [];

if (!name) {
  console.log(list.length ? "Copias disponibles (la más nueva primero):\n" + list.map((f) => "  " + f).join("\n") : "No hay copias en storage/backups.");
  console.log("\nPara restaurar: npm run restore -- <nombre> --si   (con la web apagada)");
  process.exit(0);
}
if (!list.includes(name)) {
  console.error(`❌ No encuentro ${name} en storage/backups`);
  process.exit(1);
}
const src = path.join(dir, name);
const check = new DatabaseSync(src, { readOnly: true });
const ok = Object.values(check.prepare("PRAGMA integrity_check").get())[0] === "ok";
const users = check.prepare("SELECT COUNT(*) AS n FROM users").get().n;
check.close();
if (!ok) {
  console.error("❌ Esa copia está dañada; elige otra.");
  process.exit(1);
}
if (confirm !== "--si") {
  console.log(`La copia ${name} está bien (${users} miembros). Añade --si para restaurarla.`);
  process.exit(0);
}
const live = path.join(storage, "app.db");
const stamp = new Date().toISOString().slice(0, 16).replace(/[T:]/g, "-");
if (fs.existsSync(live)) {
  // Se guarda la actual completa (incluido lo pendiente del WAL) antes de reemplazarla.
  const cur = new DatabaseSync(live);
  cur.exec(`VACUUM INTO '${path.join(storage, `app-antes-de-restaurar-${stamp}.db`).replace(/'/g, "''")}'`);
  cur.close();
}
for (const ext of ["", "-wal", "-shm"]) fs.rmSync(live + ext, { force: true });
fs.copyFileSync(src, live);
console.log(`✅ Restaurada ${name}. La anterior está en storage/app-antes-de-restaurar-${stamp}.db. Ya puedes encender la web.`);
