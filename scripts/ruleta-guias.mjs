// Carga (o pone al día) las guías en PDF que regala arboldenavidad.paumartifelip.com. Van en la tabla ruleta_cuentos desde el número 3001.
// Uso: node scripts/ruleta-guias.mjs /ruta/guias.json   ([["código del archivo en Drive", "Título"], …]; las nuevas, siempre al final)
// Los enlaces no van en el repositorio (es público). Lee DATABASE_URL de la terminal o de .env.local.
import fs from "node:fs";
import { connect } from "./pg-tools.mjs";

const rows = JSON.parse(fs.readFileSync(process.argv[2], "utf8")).map(([id, title], i) => {
  if (!/^[\w-]{20,}$/.test(id) || !title?.trim()) throw new Error(`No entiendo la guía ${i + 1}`);
  return { num: 3001 + i, title: title.trim(), ref: "", body: `https://drive.google.com/file/d/${id}/view` };
});
if (!rows.length) throw new Error("Ninguna guía");
const sql = connect();
try {
  await sql`INSERT INTO ruleta_cuentos ${sql(rows)} ON CONFLICT (num) DO UPDATE SET title = excluded.title, ref = excluded.ref, body = excluded.body`;
  const [{ c, g }] = await sql`SELECT COUNT(*) FILTER (WHERE num < 1000) c, COUNT(*) FILTER (WHERE num > 3000) g FROM ruleta_cuentos`;
  console.log(`✅ ${rows.length} guías leídas; en la tabla hay ${g} guías y ${c} cuentos`);
} finally {
  await sql.end();
}
