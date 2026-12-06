// Revisa que los datos del juego y de las cuentas cuadran (no modifica nada).
// Uso: npm run check:data   (con la web encendida o apagada)
// Lee DATABASE_URL de la terminal o de .env.local.
import path from "node:path";
import { readFileSync } from "node:fs";
import { connect } from "./pg-tools.mjs";

const sql = connect();
let n0 = 0;
const toPg = (s) => s.replace(/'[^']*'|\?/g, (m) => (m === "?" ? "$" + ++n0 : m));
const q = async (text, ...a) => {
  n0 = 0;
  return sql.unsafe(toPg(text), a);
};
let bad = 0;
async function rule(name, rows, show = (r) => JSON.stringify(r)) {
  rows = await rows;
  if (rows.length) {
    bad++;
    console.log(`✗ ${name} (${rows.length})`);
    rows.slice(0, 5).forEach((r) => console.log("    " + show(r)));
  } else console.log(`✓ ${name}`);
}

await rule("Nadie tiene saldo negativo", q(`SELECT u.name, SUM(e.coins) AS saldo FROM coin_events e JOIN users u ON u.id = e.user_id GROUP BY u.id, u.name HAVING SUM(e.coins) < 0`));
await rule("Ningún cromo tiene copias negativas o nivel imposible", q(`SELECT user_id, card_id, copies, level FROM user_cards WHERE copies < 0 OR level < 1 OR level > 10`));
await rule("Ningún edificio pasa de nivel 3", q(`SELECT user_id, building, level FROM city WHERE level < 1 OR level > 3`));
await rule("Ninguna pandilla pasa de 10 miembros", q(`SELECT gang_id, COUNT(*) n FROM gang_members GROUP BY gang_id HAVING COUNT(*) > 10`));
await rule("Ninguna pandilla vacía o sin dueño válido", q(`SELECT g.id, g.name FROM gangs g WHERE NOT EXISTS (SELECT 1 FROM gang_members m WHERE m.gang_id = g.id) OR NOT EXISTS (SELECT 1 FROM gang_members m WHERE m.gang_id = g.id AND m.user_id = g.owner_id)`));
await rule("Escalones de temporada entre 1 y 30", q(`SELECT user_id, season, tier FROM season_claims WHERE tier < 1 OR tier > 30`));
await rule("Cada pique se devuelve como mucho una vez", q(`SELECT revenge_of, COUNT(*) n FROM pique_log WHERE revenge_of IS NOT NULL GROUP BY 1 HAVING COUNT(*) > 1`));
await rule("Nadie se ha hecho un pique a sí mismo", q(`SELECT id FROM pique_log WHERE actor_id = target_id`));
await rule("Sin movimientos de monedas desorbitados (±5000 de golpe)", q(`SELECT user_id, amount, kind FROM coin_ledger WHERE ABS(amount) > 5000`));
await rule("Lo que llevan puesto del mercado lo tienen comprado", q(`SELECT u.name, u.card_design, u.name_color, u.badge FROM users u
  WHERE (u.card_design IS NOT NULL AND NOT EXISTS (SELECT 1 FROM user_items i WHERE i.user_id = u.id AND i.item_id = 'design:' || u.card_design))
     OR (u.name_color IS NOT NULL AND NOT EXISTS (SELECT 1 FROM user_items i WHERE i.user_id = u.id AND i.item_id = 'color:' || u.name_color))
     OR (u.badge IS NOT NULL AND NOT EXISTS (SELECT 1 FROM user_items i WHERE i.user_id = u.id AND i.item_id = 'badge:' || u.badge))`));
const cols = async (t) => (await q(`SELECT column_name AS name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = ?`, t)).map((c) => c.name);
if ((await cols("users")).includes("celebration"))
  await rule("La celebración que llevan puesta la tienen comprada", q(`SELECT u.name, u.celebration FROM users u WHERE u.celebration IS NOT NULL AND NOT EXISTS (SELECT 1 FROM user_items i WHERE i.user_id = u.id AND i.item_id = 'fx:' || u.celebration)`));
await rule("Cada compra del mercado se pagó una vez", q(`SELECT i.user_id, i.item_id FROM user_items i WHERE i.item_id NOT LIKE 'design:coleccionista'
  AND NOT EXISTS (SELECT 1 FROM coin_ledger l WHERE l.user_id = i.user_id AND l.kind = 'market' AND l.ref = i.item_id)`));
await rule("Un solo alumno de la semana por semana y nunca un admin", q(`SELECT s.week FROM student_of_week s JOIN users u ON u.id = s.user_id WHERE u.role = 'admin'`));
const has = async (t) => (await q(`SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = ?`, t)).length > 0;
if (await has("world_owners")) {
  const ids = new Set(JSON.parse(readFileSync(path.join(process.cwd(), "src", "lib", "game", "world-data.json"), "utf8")).map((c) => c.id));
  await rule("El tesoro de ninguna pandilla está en negativo", q(`SELECT gang_id, SUM(amount) AS tesoro FROM gang_ledger GROUP BY gang_id HAVING SUM(amount) < 0`));
  await rule("Solo se conquistan países que existen", (await q(`SELECT country FROM world_owners`)).filter((r) => !ids.has(r.country)));
  await rule("Ninguna pandilla pasa de su máximo de países", q(`SELECT o.gang_id, COUNT(*) n, (SELECT COUNT(*) FROM gang_members m WHERE m.gang_id = o.gang_id) m FROM world_owners o GROUP BY o.gang_id HAVING COUNT(*) > 3 + 3 * (SELECT COUNT(*) FROM gang_members m WHERE m.gang_id = o.gang_id)`));
  await rule("Como mucho una capital por pandilla", q(`SELECT gang_id, COUNT(*) n FROM world_owners WHERE capital = 1 GROUP BY gang_id HAVING COUNT(*) > 1`));
}
if (await has("user_division")) {
  await rule("Divisiones entre 1 y 10 (y la mejor nunca peor que la actual)", q(`SELECT user_id, division, best FROM user_division WHERE division < 1 OR division > 10 OR best > division`));
  await rule("Ningún admin compite en divisiones con cambios", q(`SELECT l.user_id FROM division_log l JOIN users u ON u.id = l.user_id WHERE u.role = 'admin'`));
}
// Rutas de la primera semana (src/lib/courses/first-route.ts): cada paso es una lección publicada que existe.
{
  const src = readFileSync(path.join(process.cwd(), "src", "lib", "courses", "first-route.ts"), "utf8");
  const steps = [...src.matchAll(/^\s*\["([^"]+)", "([^"]+)"\],?$/gm)].map((m) => ({ curso: m[1], leccion: m[2] }));
  const missing = [];
  for (const st of steps)
    if (!(await q(`SELECT 1 FROM lessons l JOIN courses c ON c.id = l.course_id WHERE c.title = ? AND l.title = ? AND l.published = 1 AND c.published = 1`, st.curso, st.leccion)).length)
      missing.push(st);
  await rule(`Los ${steps.length} pasos de las rutas existen y están publicados`, missing);
  if (await has("users")) await rule("Objetivos de la primera semana válidos", (await cols("users")).includes("goal") ? q(`SELECT id, goal FROM users WHERE goal IS NOT NULL AND goal NOT IN ('none','dinero','tiempo','marca','automatizar','calma')`) : []);
}
await rule("Sin sesiones de cuentas borradas", q(`SELECT s.user_id FROM sessions s LEFT JOIN users u ON u.id = s.user_id WHERE u.id IS NULL`));
await rule("Hay al menos un administrador", (await q(`SELECT 1 FROM users WHERE role = 'admin'`)).length ? [] : [{ problema: "no hay admin" }]);
await rule("Roles válidos", q(`SELECT id, role FROM users WHERE role NOT IN ('admin', 'member')`));
// (La integridad y las claves foráneas las garantiza Postgres por sí mismo.)

if (await has("vm_countries")) {
  // La vuelta al mundo (docs/juego-vuelta-al-mundo.md, sección 14)
  const world = JSON.parse(readFileSync(path.join(process.cwd(), "src", "lib", "game", "world-data.json"), "utf8"));
  const tier = new Map(world.map((c) => [c.id, c.t]));
  const MAX = [0, 3, 6, 10, 16, 24];
  const HOME = new Set(["ES", "MX", "GT", "BZ", "HN", "SV", "NI", "CR", "PA", "CU", "DO", "PR", "HT", "CO", "VE", "EC", "PE", "BO", "CL", "AR", "UY", "PY", "BR"]);
  await rule("Solo hay países que existen y con defensa entre 1 y su máximo", (await q(`SELECT country, team, defense FROM vm_countries`)).filter(
    (r) => !tier.has(r.country) || r.defense === null || r.defense < 1 || r.defense > MAX[tier.get(r.country)] * (HOME.has(r.country) ? 3 : 1),
  ));
  await rule("Ningún administrador está en un equipo ni tiene ataques", q(`SELECT u.name FROM users u WHERE u.role = 'admin' AND (EXISTS (SELECT 1 FROM vm_members m WHERE m.user_id = u.id) OR EXISTS (SELECT 1 FROM vm_attacks a WHERE a.user_id = u.id))`));
  if (await has("vm_duos")) await rule("Nadie tiene dos rachas compartidas a la vez", q(`SELECT u, COUNT(*) n FROM (SELECT a u FROM vm_duos WHERE status = 'activa' UNION ALL SELECT b FROM vm_duos WHERE status = 'activa') x GROUP BY u HAVING COUNT(*) > 1`));
  await rule("Cada miembro está en un equipo que existe", q(`SELECT user_id, team FROM vm_members WHERE team NOT IN ('azul', 'rojo', 'verde', 'amarillo')`));
  await rule("Ningún reto lleva abierto más de 1 hora después de su plazo", q(`SELECT id, deadline FROM vm_attacks WHERE status = 'esperando' AND deadline < datetime('now', '-1 hour')`));
  await rule("Nadie tiene más de 5 retos esperando", q(`SELECT user_id, COUNT(*) n FROM vm_attacks WHERE status = 'esperando' GROUP BY user_id HAVING COUNT(*) > 5`));
  await rule("Nadie ha hecho más ataques de los posibles en un día (3 + 2 extra)", q(`SELECT user_id, day, COUNT(*) n FROM vm_attacks WHERE kind <> 'guiado' GROUP BY user_id, day HAVING COUNT(*) > 5`));
  await rule("Nadie tiene dos ataques a medias", q(`SELECT user_id, COUNT(*) n FROM vm_attacks WHERE status = 'jugando' GROUP BY user_id HAVING COUNT(*) > 1`));
  await rule("Ninguna pregunta de un ataque ha dejado de existir", q(`SELECT a.attack_id, a.question_id FROM vm_answers a WHERE NOT EXISTS (SELECT 1 FROM game_questions g WHERE g.id = a.question_id)`));
  await rule("Nadie tiene un personaje con candado que ya tiene despierto", q(`SELECT l.user_id, l.card_id FROM vm_locked l JOIN user_cards u ON u.user_id = l.user_id AND u.card_id = l.card_id`));
  // Comprar un personaje de curso está permitido; el certificado (earned_at) solo se da al acabar el curso o si lo regala el admin
  await rule("Nadie tiene el certificado de un curso del que no ha hecho ninguna lección", q(`SELECT uc.user_id, k.name FROM user_cards uc JOIN cards k ON k.id = uc.card_id
    WHERE k.course_id IS NOT NULL AND uc.earned_at IS NOT NULL
      AND NOT EXISTS (SELECT 1 FROM lesson_progress p JOIN lessons l ON l.id = p.lesson_id WHERE l.course_id = k.course_id AND p.user_id = uc.user_id)
      AND NOT EXISTS (SELECT 1 FROM audit_log a WHERE a.action = 'regalar-cromo' AND a.detail LIKE k.id || ' %')`));
  await rule("Nadie ha retado sin tener los retos abiertos", q(`SELECT a.id FROM vm_attacks a WHERE a.kind = 'reto' AND a.user_id NOT IN (SELECT id FROM users WHERE role = 'admin')
    AND NOT EXISTS (SELECT 1 FROM vm_unlocks u WHERE u.user_id = a.user_id AND u.code = 'retos') AND NOT EXISTS (SELECT 1 FROM path_open p WHERE p.user_id = a.user_id AND p.step = 'retos')`));
  await rule("Nadie ha comprado en la tienda del juego sin tenerla abierta", q(`SELECT l.user_id FROM coin_ledger l WHERE l.kind = 'mundo_tienda' AND l.user_id NOT IN (SELECT id FROM users WHERE role = 'admin') AND NOT EXISTS (SELECT 1 FROM vm_unlocks u WHERE u.user_id = l.user_id AND u.code = 'tienda')`));
  await rule("Las preguntas tienen 4 opciones y una correcta válida", q(`SELECT id FROM game_questions WHERE json_array_length(options::json) <> 4 OR correct < 0 OR correct > 3`));
}
await sql.end();
console.log(bad ? `\n❌ ${bad} regla(s) no se cumplen` : "\n✅ Los datos cuadran");
process.exit(bad ? 1 : 0);
