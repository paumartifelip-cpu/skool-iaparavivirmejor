// Revisa que todas las acciones del servidor (archivos "use server") comprueben quién llama:
// cada función exportada (o la *Impl que envuelve) debe llamar a requireUser/requireAdmin/getCurrentUser
// en sus primeras líneas. Las que tocan cosas de administración deben llamar a requireAdmin.
// Uso: npm run check:actions
import fs from "node:fs";
import path from "node:path";

const dir = "src/lib";
// Acciones que a propósito no piden sesión (entrar, salir…)
const PUBLIC = new Set(["loginAction", "logoutAction", "joinAction", "setCourseView", "emailLoginLinkAction", "openGift", "checkName", "checkCoupon", "contarProblema", "apuntarme"]);
// Acciones de miembros con nombre «de admin» que ya comprueban que eres el autor (revisadas a mano)
const MEMBER_OK = new Set(["createGang", "deletePost", "addComment", "deleteComment", "updateProfile"]);
// Palabras que indican que la acción es de administración
const ADMIN_HINT = /^(create|update|delete|remove|add|reorder|move|publish|set(Role|Course|Lesson|Level|Shelf)|upload|import|edit(Course|Lesson|Module|Card|Level|About)|save(Course|Lesson|Module|Card)|toggle(Publish|Pin))/;
let bad = 0;
let total = 0;

for (const f of fs.readdirSync(dir, { recursive: true }).filter((x) => String(x).endsWith(".ts"))) {
  const src = fs.readFileSync(path.join(dir, String(f)), "utf8");
  if (!/^["']use server["']/.test(src.trimStart())) continue;
  // cuerpo de cada función (async function nombre(...) { ... } hasta la siguiente función de nivel superior)
  const bodies = {};
  const re = /^(?:export )?async function (\w+)\s*\(/gm;
  const marks = [...src.matchAll(re)];
  marks.forEach((m, i) => (bodies[m[1]] = src.slice(m.index, marks[i + 1]?.index ?? src.length)));
  for (const m of src.matchAll(/^export async function (\w+)/gm)) {
    const name = m[1];
    total++;
    if (PUBLIC.has(name)) continue;
    let body = bodies[name] ?? "";
    const impl = body.match(/guard\((\w+)/)?.[1];
    if (impl && bodies[impl]) body = bodies[impl];
    const head = body.split("\n").slice(0, 12).join("\n");
    const user = /require(User|Admin)\(|getCurrentUser\(|requireFeature\(|player\(/.test(head);
    const admin = /requireAdmin\(/.test(head);
    if (!user) {
      console.log(`✗ ${f} · ${name}: no comprueba la sesión al principio`);
      bad++;
    } else if (ADMIN_HINT.test(name) && !admin && !MEMBER_OK.has(name) && !/\/\/ miembro:/.test(body)) {
      console.log(`? ${f} · ${name}: parece de administración y no llama a requireAdmin (revisar)`);
    }
  }
}
console.log(bad ? `\n❌ ${bad} acción(es) sin comprobar la sesión` : `✅ Las ${total} acciones comprueban quién llama`);
process.exit(bad ? 1 : 0);
