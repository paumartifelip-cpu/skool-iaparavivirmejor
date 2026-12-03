// Copia de seguridad de la base de datos (segura aunque la web esté funcionando).
// Uso: npm run backup  → storage/backups/app-AAAA-MM-DD-HHMM.db (guarda las 30 últimas)
// Para programarla cada noche en el servidor: crontab -e →  0 3 * * * cd /ruta/al/proyecto && BACKUP_DIR=/ruta/externa npm run backup
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";

const storage = path.join(process.cwd(), "storage");
const dir = path.join(storage, "backups");
fs.mkdirSync(dir, { recursive: true });
const stamp = new Date().toISOString().slice(0, 16).replace("T", "-").replace(":", "");
const dest = path.join(dir, `app-${stamp}.db`);

const db = new DatabaseSync(path.join(storage, "app.db"));
db.exec(`VACUUM INTO '${dest.replace(/'/g, "''")}'`);
db.close();

const check = new DatabaseSync(dest, { readOnly: true });
const ok = check.prepare("PRAGMA integrity_check").get();
check.close();
if (Object.values(ok)[0] !== "ok") {
  console.error("❌ La copia no pasa la comprobación de integridad:", ok);
  process.exit(1);
}

const old = fs.readdirSync(dir).filter((f) => /^app-.*\.db$/.test(f)).sort().reverse().slice(30);
for (const f of old) fs.rmSync(path.join(dir, f));
console.log(`✅ Copia guardada en ${path.relative(process.cwd(), dest)} (${(fs.statSync(dest).size / 1024).toFixed(0)} KB)`);

// Copia fuera del servidor: si BACKUP_DIR apunta a otro disco o a una carpeta sincronizada con la nube,
// se guarda allí la base de datos y una réplica de storage/uploads (solo se copian los archivos nuevos,
// porque cada subida tiene un nombre único y no se modifica).
const offsite = process.env.BACKUP_DIR;
if (offsite) {
  const outDb = path.join(offsite, "db");
  fs.mkdirSync(outDb, { recursive: true });
  fs.copyFileSync(dest, path.join(outDb, path.basename(dest)));
  const oldOff = fs.readdirSync(outDb).filter((f) => /^app-.*\.db$/.test(f)).sort().reverse().slice(60);
  for (const f of oldOff) fs.rmSync(path.join(outDb, f));

  let copied = 0;
  const mirror = (from, to) => {
    if (!fs.existsSync(from)) return;
    fs.mkdirSync(to, { recursive: true });
    for (const e of fs.readdirSync(from, { withFileTypes: true })) {
      const a = path.join(from, e.name);
      const b = path.join(to, e.name);
      if (e.isDirectory()) mirror(a, b);
      else if (e.isFile() && (!fs.existsSync(b) || fs.statSync(b).size !== fs.statSync(a).size)) {
        fs.copyFileSync(a, b);
        copied++;
      }
    }
  };
  mirror(path.join(storage, "uploads"), path.join(offsite, "uploads"));
  console.log(`✅ Copia externa en ${offsite} (base de datos + ${copied} archivos subidos nuevos)`);
} else {
  console.log("   Consejo: pon BACKUP_DIR=/otra/ruta para guardar también la copia y los vídeos e imágenes fuera de este disco.");
}
