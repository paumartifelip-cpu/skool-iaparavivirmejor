// Los datos de alumnos.paumartifelip.com (solo los ve Pau). Viven en app_meta, no en el repositorio.
//   node scripts/alumnos.mjs                        → de cuándo son y cuánta gente hay
//   node scripts/alumnos.mjs skool <archivo.json>   → guarda la lista de Skool: { al, filas, fueraDeLista, uniones } (ver src/lib/alumnos/unir.ts)
//   node scripts/alumnos.mjs stripe <archivo.json>  → guarda los cobros (normalmente no hace falta: la web los lee sola)
//   node scripts/alumnos.mjs cambio <archivo.json>  → cuántos dólares vale cada moneda: { "eur": 1.06 }
import fs from "node:fs";
import { connect } from "./pg-tools.mjs";

const [cmd, file] = process.argv.slice(2);
const bien = {
  skool: (d) => d.al && d.filas?.length && Array.isArray(d.fueraDeLista) && d.uniones && d.filas.every((f) => f.usuario && f.nombre && typeof f.dentro === "boolean"),
  stripe: (d) => d.al && d.cobros?.length && d.suscripciones?.length && Array.isArray(d.ventas),
  cambio: (d) => d.eur > 0,
};
const sql = connect();
try {
  if (cmd) {
    if (!bien[cmd]) throw new Error(`No conozco «${cmd}».`);
    const d = JSON.parse(fs.readFileSync(file, "utf8"));
    if (!bien[cmd](d)) throw new Error("Al archivo le faltan datos.");
    await sql`INSERT INTO app_meta (key, value) VALUES (${`alumnos_${cmd}`}, ${JSON.stringify(d)}) ON CONFLICT (key) DO UPDATE SET value = excluded.value`;
  }
  for (const r of await sql`SELECT key, value FROM app_meta WHERE key LIKE 'alumnos\\_%' ORDER BY key`) {
    const d = JSON.parse(r.value);
    console.log(`· ${r.key}: ${d.filas ? `${d.filas.length} personas, del ${d.al}` : d.cobros ? `${d.cobros.length} cobros y ${d.suscripciones.length} suscripciones, del ${d.al}` : r.value}`);
  }
} catch (e) {
  console.error(`No se ha cambiado nada. ${e.message}`);
  process.exitCode = 1;
} finally {
  await sql.end();
}
