// Pruebas de seguridad con un miembro de prueba (solo contra la web en este ordenador).
// Crea un miembro temporal directamente en la base de datos, comprueba lo que NO debe poder hacer y lo borra.
// Uso: con la web arrancada en local → npm run test:security
import { createHash, randomBytes } from "node:crypto";
import { connect } from "./pg-tools.mjs";

const BASE = (process.env.BASE ?? "http://localhost:3210").replace(/\/$/, "");
if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(BASE)) {
  console.error("Esta prueba solo se ejecuta contra la web local (crea un usuario temporal en la base de datos).");
  process.exit(1);
}
const sql = connect();
const id = "sec" + randomBytes(6).toString("hex");
const token = randomBytes(32).toString("hex");
await sql`INSERT INTO users (id, email, name, password_hash, role, access, sub_status, view_mode) VALUES (${id}, ${`${id}@prueba.test`}, 'Prueba Seguridad', 'x', 'member', 'pago', 'active', 'aventura')`;
await sql`INSERT INTO sessions (token, user_id, expires_at) VALUES (${createHash("sha256").update(token).digest("hex")}, ${id}, ${new Date(Date.now() + 3600e3).toISOString()})`;
const cookie = `session=${token}; __Host-session=${token}`;
const get = (p, init = {}) => fetch(BASE + p, { redirect: "manual", ...init, headers: { cookie, ...(init.headers ?? {}) } });
// Con la carga por partes de Next, «no existe» puede llegar con código 200: entonces miramos que sea esa página.
const denied = (html) => html.includes("NEXT_HTTP_ERROR_FALLBACK;404") || html.includes("Esta página no existe");

let fails = 0;
async function check(name, fn) {
  try {
    await fn();
    console.log(`  ✓ ${name}`);
  } catch (e) {
    fails++;
    console.log(`  ✗ ${name}\n      → ${e.message}`);
  }
}
const expect = (c, m) => { if (!c) throw new Error(m); };

try {
  await check("Con sesión de miembro, la comunidad carga", async () => {
    const r = await get("/community");
    expect(r.status === 200, `status ${r.status}`);
  });
  for (const p of ["/album/gestionar", "/album/gestionar/apertura", "/juego/demo"]) {
    await check(`Un miembro no entra en ${p}`, async () => {
      const r = await get(p);
      expect(r.status !== 200 || denied(await r.text()), `devolvió la página (200)`);
    });
  }
  await check("Un miembro no ve emails de otros en Miembros", async () => {
    const html = await (await get("/members")).text();
    const [admin] = await sql`SELECT email FROM users WHERE role = 'admin' LIMIT 1`;
    expect(!html.includes(admin.email), "aparece el email del administrador");
  });
  await check("Un miembro no abre un curso privado", async () => {
    const [c] = await sql`SELECT id FROM courses WHERE access = 'private' OR published = 0 LIMIT 1`;
    if (!c) return;
    const r = await get(`/classroom/${c.id}`);
    expect(r.status === 404 || denied(await r.text()), `status ${r.status}`);
  });
  await check("Un miembro no sube vídeos ni archivos (solo su foto)", async () => {
    for (const kind of ["video", "file", "image", "constructor", "__proto__"]) {
      const r = await get(`/api/upload?kind=${kind}`, { method: "POST", body: "x", headers: { "x-filename": "a.mp4" } });
      expect(r.status === 403, `kind=${kind} devolvió ${r.status}`);
    }
  });
  await check("Subir una «imagen» que no lo es se rechaza", async () => {
    const r = await get("/api/upload?kind=public", { method: "POST", body: "<svg onload=alert(1)>", headers: { "x-filename": "a.png" } });
    expect(r.status === 400, `status ${r.status}`);
  });
  await check("Subir un SVG o HTML se rechaza", async () => {
    for (const f of ["a.svg", "a.html", "a.js"]) {
      const r = await get("/api/upload?kind=public", { method: "POST", body: "x", headers: { "x-filename": f } });
      expect(r.status === 400, `${f} devolvió ${r.status}`);
    }
  });
  await check("Una sesión caducada no sirve", async () => {
    await sql`UPDATE sessions SET expires_at = ${new Date(Date.now() - 1000).toISOString()} WHERE user_id = ${id}`;
    const r = await get("/community");
    expect([303, 307, 308].includes(r.status), `status ${r.status}`);
  });
} finally {
  await sql`DELETE FROM sessions WHERE user_id = ${id}`;
  await sql`DELETE FROM rate_hits WHERE key LIKE ${"%:" + id}`;
  await sql`DELETE FROM users WHERE id = ${id}`;
  await sql.end();
}
console.log(fails ? `\n❌ ${fails} prueba(s) fallida(s)` : "\n✅ Seguridad en orden");
process.exit(fails ? 1 : 0);
