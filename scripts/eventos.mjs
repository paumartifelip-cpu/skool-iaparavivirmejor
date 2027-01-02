// La página de clases en directo (eventos.paumartifelip.com). Los datos viven en app_meta, «eventos», no en el repositorio.
//   node scripts/eventos.mjs                      → qué clase hay puesta y cuántos toques lleva cada botón
//   node scripts/eventos.mjs poner <archivo.json> → pone la clase: { open, id, title, lead, points?, start, minutes, join?, image?, replay?, sessions? }  (image: la foto para WhatsApp, un .jpg de public/)
//                                                   (start con su zona: "2027-02-01T19:00:00+01:00"; cada clase, un id distinto)
//   node scripts/eventos.mjs abrir | cerrar       → la enseña, o deja «Muy pronto»
import fs from "node:fs";
import { connect } from "./pg-tools.mjs";

const [cmd, file] = process.argv.slice(2);
const stop = (m) => { throw new Error(m); };
const sql = connect();
try {
  await sql.begin(async (q) => {
    const [row] = await q`SELECT value FROM app_meta WHERE key = 'eventos' FOR UPDATE`;
    let e = row ? JSON.parse(row.value) : null;
    if (cmd === "poner") {
      e = JSON.parse(fs.readFileSync(file, "utf8"));
      if (!/^[a-z0-9-]+$/.test(e.id ?? "") || !e.title || !e.lead || !(e.minutes > 0)) stop("Faltan id, title, lead o minutes.");
      if (!/(Z|[+-]\d\d:\d\d)$/.test(e.start ?? "") || Number.isNaN(Date.parse(e.start))) stop("La hora tiene que llevar su zona, por ejemplo 2027-02-01T19:00:00+01:00.");
      for (const k of ["join", "replay"]) if (e[k] && !/^https:\/\//.test(e[k])) stop(`«${k}» tiene que ser un enlace https.`);
      e.open = e.open === true;
    } else if (cmd === "abrir" || cmd === "cerrar") (e ?? stop("Todavía no hay ninguna clase.")).open = cmd === "abrir";
    else if (cmd) stop(`No conozco «${cmd}».`);
    if (cmd) await q`INSERT INTO app_meta (key, value) VALUES ('eventos', ${JSON.stringify(e)}) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`;
    if (!e) return console.log("Todavía no hay ninguna clase.");
    console.log(`${e.open ? "ABIERTA" : "CERRADA"} · ${e.title} · ${new Date(e.start).toLocaleString("es-ES", { timeZone: "Europe/Madrid", dateStyle: "full", timeStyle: "short" })} (España) · ${e.minutes} min · videollamada: ${e.join ? "puesta" : "FALTA"}`);
    for (const r of await q`SELECT key, value FROM app_meta WHERE key LIKE ${`eventos_${e.id}_%`} ORDER BY key`) console.log(`· ${r.key.split("_").pop()}: ${r.value}`);
  });
} catch (err) {
  console.error(`No se ha cambiado nada. ${err.message}`);
  process.exitCode = 1;
} finally {
  await sql.end();
}
