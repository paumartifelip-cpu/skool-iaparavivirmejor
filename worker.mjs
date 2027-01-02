// Entrada de la web en Cloudflare: la que genera OpenNext más un «despertador».
// Cuando pasa un rato sin visitas, Cloudflare apaga la web y quien entra después espera 1 s o más a que arranque.
// Cada minuto (ver «triggers» en wrangler.jsonc) la web se visita a sí misma para estar siempre despierta,
// y cada copia que se despierta deja ya cargado el código de todas las páginas.
import app from "./.open-next/worker.js";

const SITE = "https://escuela.paumartifelip.com";
const SITE_HOST = new URL(SITE).host;
const AGENT = "escuela-despertador";
// Cloudflare reparte la web en varias copias: varias visitas a la vez y varias rondas para llegar a todas.
// /unete es ligera y prepara también la conexión con la base de datos. Unas 35.000 visitas al día: entra en el plan.
const VISITS = 8;
const ROUNDS = 3;
const PAUSE_MS = 19_000;

async function visit(path = "/unete") {
  try {
    const r = await fetch(`${SITE}${path}`, { headers: { "user-agent": AGENT }, signal: AbortSignal.timeout(15_000) });
    await r.arrayBuffer();
  } catch {
    // Si una falla no pasa nada: en unos segundos se repite.
  }
}

// «La escuela por dentro» (/por-dentro y /mirar/…): la muestra es igual para todo el mundo, sin sesión y con gente inventada.
// Se reparte ya hecha: el despertador la rehace entera cada dos minutos, antes de que llegue nadie. Si entran 500 personas de
// golpe, no se fabrica 500 veces ni la base de datos se entera. Si el despertador falla, a los cinco minutos se hace como siempre.
// Nada más de la escuela pasa por aquí: lo demás depende de quién entra.
const SAMPLE = /^\/(por-dentro|mirar(\/.*)?)$/;
const SAMPLE_SECONDS = 300;
const SAMPLE_PAGES = ["/por-dentro", ...["inicio", "classroom", "community", "members", "album", "calendar", "yo", "juego", "juego/personajes", "juego/tienda", "juego/objetivos"].map((p) => `/mirar/${p}`)];
/** Lo que cambia la respuesta de Next (página entera, o solo el trozo al ir de una pantalla a otra). */
const VARY = ["rsc", "next-router-state-tree", "next-router-prefetch", "next-router-segment-prefetch"];

async function sampleKey(request, url, env) {
  // La versión publicada va en la llave: al publicar no se reparte nunca una página vieja
  const parts = [env.CF_VERSION_METADATA?.id ?? "", url.host, url.pathname, url.search, ...VARY.map((h) => request.headers.get(h) ?? "")];
  const sum = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify(parts)));
  return new Request(`${SITE}/__muestra/${Array.from(new Uint8Array(sum), (b) => b.toString(16).padStart(2, "0")).join("")}`);
}

async function keepSample(key, res) {
  try {
    const body = await res.arrayBuffer();
    // Una página con un fallo dentro no se reparte
    if (/(^|\n|")\d*[0-9a-f]*:E\{/.test(new TextDecoder().decode(body))) return;
    const h = new Headers(res.headers);
    h.set("x-muestra-cc", h.get("cache-control") ?? "");
    h.set("cache-control", `public, s-maxage=${SAMPLE_SECONDS}`);
    h.delete("vary");
    await caches.default.put(key, new Response(body, { status: 200, headers: h }));
  } catch {
    // Si no se puede guardar, la próxima visita se hace como siempre.
  }
}

async function sample(request, url, env, ctx) {
  const key = await sampleKey(request, url, env);
  // El despertador no la coge hecha: la hace de nuevo
  const hit = request.headers.get("user-agent") === AGENT ? undefined : await caches.default.match(key).catch(() => undefined);
  if (hit) {
    const h = new Headers(hit.headers);
    // El navegador recibe lo mismo que si se hubiera hecho ahora
    for (const k of ["age", "expires", "cf-cache-status", "x-muestra-cc"]) h.delete(k);
    h.set("cache-control", hit.headers.get("x-muestra-cc") || "no-store");
    h.set("vary", VARY.join(", "));
    h.set("x-muestra", "hecha");
    return new Response(hit.body, { status: 200, headers: h });
  }
  const res = await app.fetch(request, env, ctx);
  if (res.status === 200 && !res.headers.has("set-cookie")) ctx.waitUntil(keepSample(key, res.clone()));
  return res;
}

const worker = {
  async fetch(request, env, ctx) {
    if (request.method === "GET") {
      const url = new URL(request.url);
      if (url.host === SITE_HOST && SAMPLE.test(url.pathname) && request.headers.get("x-forwarded-proto") !== "http") return sample(request, url, env, ctx);
    }
    const res = await app.fetch(request, env, ctx);
    // Después de responder: carga el código de todas las páginas (solo la primera vez en cada copia)
    if (request.headers.get("user-agent") === AGENT) ctx.waitUntil(Promise.resolve(globalThis.__next_route_preloader?.("onDemand")).catch(() => {}));
    return res;
  },
  async scheduled() {
    if (new Date().getMinutes() % 2 === 0) await Promise.all(SAMPLE_PAGES.map((p) => visit(p)));
    for (let i = 0; i < ROUNDS; i++) {
      if (i) await new Promise((r) => setTimeout(r, PAUSE_MS));
      await Promise.all(Array.from({ length: VISITS }, visit));
    }
  },
};

export default worker;
