// Carga (o pone al día) la habilidad de edición de vídeos que regala el árbol a los de Skool: tabla ruleta_cuentos, número 1902 (SKILL en src/lib/ruleta/prizes.ts).
// Uso: node scripts/ruleta-skill.mjs /ruta/habilidad.md "Título"
// El texto no va en el repositorio (es público). Lee DATABASE_URL de la terminal o de .env.local.
import fs from "node:fs";
import { connect } from "./pg-tools.mjs";

const body = fs.readFileSync(process.argv[2], "utf8").trim();
const title = process.argv[3]?.trim();
if (!body || !title) throw new Error("Falta el archivo o el título");
const sql = connect();
try {
  await sql`INSERT INTO ruleta_cuentos ${sql({ num: 1902, title, ref: "", body })} ON CONFLICT (num) DO UPDATE SET title = excluded.title, body = excluded.body`;
  console.log(`✅ «${title}» guardada: ${body.length} letras`);
} finally {
  await sql.end();
}
