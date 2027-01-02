// ¿Sigue rápida la escuela? Pasarla después de publicar cada cambio (Pau, 02-01-2027: lo más importante es que siempre vaya muy rápida).
//   env -u DATABASE_URL npm run velocidad
// Mira, sin cambiar nada: cuánto tardan las páginas públicas, las consultas lentas nuevas y las fotos de perfil que pesan demasiado.
import { connect } from "./pg-tools.mjs";

const SITE = "https://escuela.paumartifelip.com";
const PAGES = [`${SITE}/login`, `${SITE}/unete`, `${SITE}/por-dentro`, "https://eventos.paumartifelip.com/", "https://gratis.paumartifelip.com/"];
const MAX_PAGE = 800; // ms hasta que empieza a llegar, desde este ordenador (con el viaje hasta Europa)
const MAX_QUERY = 20; // ms de media
const MAX_PHOTO = 150; // KB
let bad = 0;
const line = (ok, text) => { if (!ok) bad++; console.log(`${ok ? "✓" : "⚠️  LENTO"} ${text}`); };

for (const url of PAGES) {
  const ms = [];
  for (let i = 0; i < 5; i++) { const t = performance.now(); const r = await fetch(url, { redirect: "manual" }); ms.push(performance.now() - t); await r.arrayBuffer(); }
  const mid = Math.round(ms.sort((a, b) => a - b)[2]);
  line(mid < MAX_PAGE, `${url.replace("https://", "")}: ${mid} ms`);
}
const sql = connect();
try {
  // Una consulta cambiada cuenta como nueva: así solo salen las de los últimos 3 días, no las que ya se arreglaron
  const slow = await sql.begin("read only", (q) => q`
    SELECT calls::int, mean_exec_time AS ms, left(regexp_replace(query, '\\s+', ' ', 'g'), 110) AS text FROM extensions.pg_stat_statements
     WHERE dbid = (SELECT oid FROM pg_database WHERE datname = current_database()) AND stats_since > now() - interval '3 days'
       AND calls >= 20 AND mean_exec_time > ${MAX_QUERY} AND query ~* '^\\s*(select|with|insert|update|delete)' AND query !~* 'pg_stat|information_schema' ORDER BY mean_exec_time DESC LIMIT 10`);
  line(!slow.length, `consultas nuevas de más de ${MAX_QUERY} ms: ${slow.length}`);
  for (const s of slow) console.log(`   ${Math.round(s.ms)} ms × ${s.calls}: ${s.text}`);
  const photos = await sql.begin("read only", (q) => q`SELECT avatar FROM users WHERE avatar IS NOT NULL`);
  const kb = await Promise.all(photos.map(async ({ avatar }) => (await (await fetch(new URL(avatar, SITE))).arrayBuffer()).byteLength / 1024));
  const big = kb.filter((x) => x > MAX_PHOTO);
  line(!big.length, `fotos de perfil: ${photos.length}, ${Math.round(kb.reduce((a, b) => a + b, 0))} KB en total, ${big.length} de más de ${MAX_PHOTO} KB`);
} finally {
  await sql.end();
}
console.log(bad ? `\n${bad} cosas que mirar.` : "\n✅ La escuela va rápida.");
process.exitCode = bad ? 1 : 0;
