// Prueba rápida de que la web responde y de que las barreras de seguridad siguen en su sitio.
// Uso: con la web arrancada → npm run smoke   (o BASE=https://tu-dominio npm run smoke)
const BASE = (process.env.BASE ?? "http://localhost:3210").replace(/\/$/, "");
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
const get = (path, init = {}) => fetch(BASE + path, { redirect: "manual", ...init });
function expect(cond, msg) {
  if (!cond) throw new Error(msg);
}

console.log(`Comprobando ${BASE}\n`);

await check("La web y la base de datos responden", async () => {
  const r = await get("/api/health");
  const j = await r.json();
  expect(r.status === 200 && j.ok === true, `health devolvió ${r.status} ${JSON.stringify(j)}`);
});

await check("La página de entrar carga", async () => {
  const r = await get("/login");
  expect(r.status === 200, `status ${r.status}`);
});

for (const path of [
  "/inicio", "/community", "/classroom", "/members", "/settings", "/perfil", "/logros", "/calendar", "/album",
  "/juego", "/juego/ciudad", "/juego/pasaporte", "/juego/tienda", "/juego/personajes", "/juego/objetivos",
  "/map", "/search", "/ver/x", "/classroom/x", "/community/x", "/members/x", "/album/gestionar",
  "/juego/como", "/juego/temporada", "/juego/admin", "/juego/ataque/x", "/juego/defender/x",
]) {
  await check(`Sin sesión, ${path} manda a /login`, async () => {
    const r = await get(path);
    expect([303, 307, 308].includes(r.status) && (r.headers.get("location") ?? "").includes("/login"), `status ${r.status}`);
  });
}

// Direcciones antiguas: mandan a su sitio nuevo (que a su vez pide entrar).
for (const [from, to] of [["/tienda", "/juego/tienda"], ["/leaderboards", "/juego/objetivos"], ["/juego/division", "/juego/objetivos"], ["/juego/carta", "/juego/pasaporte"], ["/about", "/inicio"]]) {
  await check(`${from} manda a ${to}`, async () => {
    const r = await get(from);
    expect([307, 308].includes(r.status) && new URL(r.headers.get("location") ?? "", BASE).pathname === to, `status ${r.status}`);
  });
}

await check("Una cookie de sesión inventada no sirve", async () => {
  for (const name of ["session", "__Host-session"]) {
    const r = await get("/community", { headers: { cookie: `${name}=${"a".repeat(64)}` } });
    expect([303, 307, 308].includes(r.status), `con ${name} inventada devolvió ${r.status}`);
  }
});

await check("Los archivos privados piden sesión", async () => {
  const r = await get("/media/image/x.png");
  expect(r.status === 401, `status ${r.status}`);
});

await check("El buscador pide sesión", async () => {
  for (const path of ["/api/buscar", "/api/buscar?q=gemini"]) {
    const r = await get(path);
    expect(r.status === 401, `${path}: status ${r.status}`);
  }
});

await check("No se puede salir de la carpeta de archivos (../)", async () => {
  const r = await get("/media/public/..%2f..%2fapp.db");
  expect(r.status === 404 || r.status === 400, `status ${r.status}`);
});

await check("Subir archivos pide sesión", async () => {
  const r = await get("/api/upload?kind=public", { method: "POST", body: "x" });
  expect(r.status === 401, `status ${r.status}`);
});

await check("Subir archivos desde otra web se rechaza", async () => {
  const r = await get("/api/upload?kind=public", { method: "POST", body: "x", headers: { origin: "https://otra-web.example" } });
  expect(r.status === 403, `status ${r.status}`);
});

await check("Un certificado que no existe da 404", async () => {
  const r = await get("/certificado/no-existe-123");
  expect(r.status === 404, `status ${r.status}`);
});

await check("Cabeceras de seguridad presentes", async () => {
  const r = await get("/login");
  const h = r.headers;
  const csp = h.get("content-security-policy") ?? "";
  expect(csp.includes("frame-ancestors 'none'") && csp.includes("object-src 'none'"), "falta o está incompleta la Content-Security-Policy");
  expect(h.get("x-frame-options") === "DENY", "falta X-Frame-Options: DENY");
  expect(h.get("x-content-type-options") === "nosniff", "falta X-Content-Type-Options: nosniff");
  expect(!!h.get("referrer-policy"), "falta Referrer-Policy");
  expect(!h.get("x-powered-by"), "se está anunciando el servidor (X-Powered-By)");
  if (BASE.startsWith("https://")) expect(!!h.get("strict-transport-security"), "falta HSTS en producción");
});

await check("Los secretos no se sirven", async () => {
  for (const p of ["/.env", "/.env.local", "/storage/app.db", "/app.db"]) {
    const r = await get(p);
    expect(r.status !== 200 || !(await r.text()).includes("ADMIN_PASSWORD"), `${p} es accesible`);
    expect(r.status !== 200 || !(r.headers.get("content-type") ?? "").includes("octet-stream"), `${p} devuelve un archivo`);
  }
});

console.log(fails ? `\n❌ ${fails} comprobación(es) fallida(s)` : "\n✅ Todo en orden");
process.exit(fails ? 1 : 0);
