// Prueba de entrada: un alumno entra, hace cosas, sale, vuelve a entrar → ¿sigue todo?
// Crea un alumno temporal (@prueba.test) directamente en la base de datos y lo borra al acabar.
// Uso: con la web arrancada en local en modo producción (cookie __Host-session) → npm run test:entrada
import { randomBytes, scryptSync } from "node:crypto";
import { connect } from "./pg-tools.mjs";

const BASE = (process.env.BASE ?? "http://localhost:3210").replace(/\/$/, "");
if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(BASE)) {
  console.error("Esta prueba solo se ejecuta contra la web local (crea un alumno temporal en la base de datos).");
  process.exit(1);
}
const sql = connect();
const N = 2 ** 15;
const hash = (p) => { const s = randomBytes(16).toString("hex"); return `s2$${N}$${s}$${scryptSync(p, s, 64, { N, r: 8, p: 1, maxmem: 256 * N * 8 }).toString("hex")}`; };

const id = "e2e" + randomBytes(6).toString("hex");
const email = `${id}@prueba.test`;
const pass = "Prueba-" + randomBytes(6).toString("hex");
let ok = true;
const check = (c, m) => { console.log(`  ${c ? "✓" : "✗"} ${m}`); if (!c) ok = false; };

async function login(password) {
  const page = await fetch(BASE + "/login", { redirect: "manual" });
  const html = await page.text();
  const fd = new FormData();
  for (const m of html.matchAll(/<input type="hidden" name="(\$ACTION[^"]*)"(?: value="([^"]*)")?/g))
    fd.append(m[1], (m[2] ?? "").replace(/&quot;/g, '"').replace(/&amp;/g, "&"));
  fd.append("email", email.toUpperCase()); // con mayúsculas: debe dar igual
  fd.append("password", password);
  const r = await fetch(BASE + "/login", { method: "POST", body: fd, redirect: "manual" });
  const cookie = (r.headers.get("set-cookie") ?? "").match(/__Host-session=([^;]+)/)?.[1];
  return { status: r.status, location: r.headers.get("location") ?? r.headers.get("x-action-redirect"), cookie };
}
const get = (p, token) => fetch(BASE + p, { redirect: "manual", headers: token ? { cookie: `__Host-session=${token}` } : {} });

try {
  await sql`INSERT INTO users (id, email, name, password_hash, role, access, sub_status, view_mode) VALUES (${id}, ${email}, 'Alumna Prueba', ${hash(pass)}, 'member', 'pago', 'active', 'aventura')`;
  const [lesson] = await sql`SELECT l.id, l.course_id FROM lessons l JOIN courses c ON c.id = l.course_id
    WHERE l.published = 1 AND c.published = 1 AND c.access = 'open' ORDER BY c.position, l.position LIMIT 1`;
  if (!lesson) throw new Error("No hay ninguna lección publicada en un curso abierto para probar.");

  console.log("1) Primera entrada");
  const bad = await login("contraseña-mala");
  check(!bad.cookie, "con contraseña mala no entra");
  const a = await login(pass);
  check(!!a.cookie, `con la buena entra (estado ${a.status}, va a ${a.location})`);
  const cls = await get("/classroom", a.cookie);
  check(cls.status === 200, `ve el classroom (${cls.status})`);

  console.log("2) Hace cosas: completa una lección y escribe su perfil");
  await sql`INSERT INTO lesson_progress (user_id, lesson_id) VALUES (${id}, ${lesson.id})`;
  await sql`UPDATE users SET bio = 'Mi bio de prueba', location = 'Igualada' WHERE id = ${id}`;
  const before = {
    progress: (await sql`SELECT COUNT(*)::int n FROM lesson_progress WHERE user_id = ${id}`)[0].n,
    rows: await sql`SELECT bio, location FROM users WHERE id = ${id}`,
  };

  console.log("3) Sale (cierra sesión) y la sesión deja de valer");
  await sql`DELETE FROM sessions WHERE user_id = ${id}`; // lo mismo que hace «Salir»
  const out = await get("/classroom", a.cookie);
  check(out.status === 307 || out.status === 302 || out.status === 303, `sin sesión le manda a /login (${out.status} → ${out.headers.get("location")})`);

  console.log("4) Vuelve a entrar");
  const b = await login(pass);
  check(!!b.cookie, "vuelve a entrar con su contraseña");
  const after = {
    progress: (await sql`SELECT COUNT(*)::int n FROM lesson_progress WHERE user_id = ${id}`)[0].n,
    rows: await sql`SELECT bio, location FROM users WHERE id = ${id}`,
  };
  check(after.progress === before.progress && after.progress === 1, `su lección completada sigue ahí (${after.progress})`);
  check(after.rows[0].bio === "Mi bio de prueba" && after.rows[0].location === "Igualada", "su perfil sigue igual");
  const course = await get(`/classroom/${lesson.course_id}`, b.cookie);
  const html = await course.text();
  check(course.status === 200, `abre el curso (${course.status})`);
  check(/[1-9]\d*\s?%/.test(html), "la página del curso muestra su avance (%)");

  console.log("5) Sesión caducada (pasa de 30 días)");
  await sql`UPDATE sessions SET expires_at = '2000-01-01T00:00:00Z' WHERE user_id = ${id}`;
  const exp = await get("/classroom", b.cookie);
  check(exp.status !== 200, `le pide entrar otra vez (${exp.status})`);
  const c = await login(pass);
  const left = (await sql`SELECT COUNT(*)::int n FROM lesson_progress WHERE user_id = ${id}`)[0].n;
  check(!!c.cookie && left === 1, "vuelve a entrar y su progreso sigue intacto");

  console.log("6) Entra en varios dispositivos a la vez (12)");
  for (let i = 0; i < 12; i++) await login(pass);
  const s = (await sql`SELECT COUNT(*)::int n FROM sessions WHERE user_id = ${id}`)[0].n;
  const left2 = (await sql`SELECT COUNT(*)::int n FROM lesson_progress WHERE user_id = ${id}`)[0].n;
  check(s <= 10 && left2 === 1, `como mucho 10 sesiones abiertas (${s}) y nada borrado`);
} catch (e) {
  ok = false;
  console.error("ERROR:", e);
} finally {
  await sql`DELETE FROM login_attempts WHERE key = ${"email:" + email}`.catch(() => {});
  await sql`DELETE FROM users WHERE id = ${id}`; // borra al alumno de prueba
  const [{ n }] = await sql`SELECT COUNT(*)::int n FROM users WHERE id = ${id}`;
  console.log(n === 0 ? "🧹 Alumno de prueba borrado" : "⚠️ No se pudo borrar el alumno de prueba " + id);
  await sql.end();
  console.log(ok ? "\nTODO BIEN" : "\nHAY FALLOS");
  if (!ok) process.exitCode = 1;
}
