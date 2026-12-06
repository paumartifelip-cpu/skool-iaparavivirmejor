// Copia de seguridad de la base de datos (Postgres / Supabase). Se puede hacer con la web funcionando.
// Uso: npm run backup  → storage/backups/escuela-AAAA-MM-DD-HHMMSS.json.gz (guarda las 30 últimas)
// Lee DATABASE_URL de la terminal o de .env.local. Con Supabase, usa la del puerto 5432 («Session pooler»).
// Para guardar también una copia fuera de este ordenador: BACKUP_DIR=/ruta/externa npm run backup
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { connect, dumpAll } from "./pg-tools.mjs";

const dir = path.join(process.cwd(), "storage", "backups");
fs.mkdirSync(dir, { recursive: true });
// Nombre con fecha y hora hasta el segundo; nunca se sobrescribe una copia que ya existe.
const stamp = new Date().toISOString().slice(0, 19).replace("T", "-").replace(/:/g, "");
let dest = path.join(dir, `escuela-${stamp}.json.gz`);
for (let i = 2; fs.existsSync(dest); i++) dest = path.join(dir, `escuela-${stamp}-${i}.json.gz`);

const sql = connect();
try {
  const dump = await dumpAll(sql);
  fs.writeFileSync(dest, zlib.gzipSync(JSON.stringify(dump)));
  // Comprobación: se vuelve a leer el archivo y se cuentan las filas
  const back = JSON.parse(zlib.gunzipSync(fs.readFileSync(dest)).toString("utf8"));
  for (const [t, { rows }] of Object.entries(dump.tables)) {
    if (back.tables[t]?.rows.length !== rows.length) throw new Error(`La copia de ${t} no cuadra`);
  }
  const total = Object.values(dump.tables).reduce((n, t) => n + t.rows.length, 0);
  console.log(`✅ Copia guardada en ${path.relative(process.cwd(), dest)} (${(fs.statSync(dest).size / 1024).toFixed(0)} KB, ${total} filas, ${dump.users} miembros)`);
} catch (e) {
  fs.rmSync(dest, { force: true });
  console.error("❌ No se pudo hacer la copia:", e.message);
  process.exitCode = 1;
} finally {
  await sql.end();
}

if (!process.exitCode) {
  // (al restaurar no se borra ninguna copia vieja: podría ser justo la que se está restaurando)
  const old = process.env.KEEP_ALL_BACKUPS ? [] : fs.readdirSync(dir).filter((f) => /^escuela-.*\.json\.gz$/.test(f)).sort().reverse().slice(30);
  for (const f of old) fs.rmSync(path.join(dir, f));

  const offsite = process.env.BACKUP_DIR;
  if (offsite) {
    const outDb = path.join(offsite, "db");
    fs.mkdirSync(outDb, { recursive: true });
    fs.copyFileSync(dest, path.join(outDb, path.basename(dest)));
    const oldOff = fs.readdirSync(outDb).filter((f) => /^escuela-.*\.json\.gz$/.test(f)).sort().reverse().slice(60);
    for (const f of oldOff) fs.rmSync(path.join(outDb, f));
    console.log(`✅ Copia externa en ${outDb}`);
  } else {
    console.log("   Consejo: pon BACKUP_DIR=/otra/ruta para guardar también la copia fuera de este ordenador.");
  }
  console.log("   Los archivos subidos (fotos, documentos) están en Cloudflare R2: se copian aparte (mira docs/despliegue.md).");
}
