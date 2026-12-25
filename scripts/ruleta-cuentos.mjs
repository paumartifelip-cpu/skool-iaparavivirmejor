// Carga (o pone al día) los cuentos que regala arboldenavidad.paumartifelip.com en la tabla ruleta_cuentos.
// Uso: node scripts/ruleta-cuentos.mjs /ruta/colorin-colorado-103-cuentos.md
// El archivo no se guarda en el repositorio (es público). Lee DATABASE_URL de la terminal o de .env.local.
import fs from "node:fs";
import { connect } from "./pg-tools.mjs";

const text = fs.readFileSync(process.argv[2], "utf8");
const rows = [];
for (const part of text.split(/^### Cuento /m).slice(1)) {
  const [head, ...rest] = part.split("\n");
  const m = /^(\d+)\. (.+)$/.exec(head.trim());
  const lines = rest.map((l) => l.trim());
  // El cuento acaba donde empieza lo siguiente (otro ancla, una raya o un tema)
  const end = lines.findIndex((l) => l === "---" || l.startsWith("<a id") || l.startsWith("## "));
  const body = (end < 0 ? lines : lines.slice(0, end)).filter(Boolean);
  const ref = /^\*\*Referencia:\*\* (.+)$/.exec(body[0] ?? "")?.[1] ?? "";
  if (ref) body.shift();
  if (!m || !body.length) throw new Error(`No entiendo este cuento: ${head}`);
  rows.push({ num: Number(m[1]), title: m[2].trim(), ref, body: body.join("\n\n") });
}
if (new Set(rows.map((r) => r.num)).size !== rows.length || !rows.length) throw new Error("Números repetidos o ningún cuento");
const sql = connect();
try {
  await sql`INSERT INTO ruleta_cuentos ${sql(rows)} ON CONFLICT (num) DO UPDATE SET title = excluded.title, ref = excluded.ref, body = excluded.body`;
  const [{ n, corto }] = await sql`SELECT COUNT(*) n, MIN(LENGTH(body)) corto FROM ruleta_cuentos`;
  console.log(`✅ ${rows.length} cuentos leídos; ${n} en la tabla (el más corto, ${corto} letras)`);
} finally {
  await sql.end();
}
