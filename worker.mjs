// Entrada de la web en Cloudflare: la que genera OpenNext más un «despertador».
// Cuando pasa un rato sin visitas, Cloudflare apaga la web y quien entra después espera 1 s o más a que arranque.
// Cada minuto (ver «triggers» en wrangler.jsonc) la web se visita a sí misma para estar siempre despierta,
// y cada copia que se despierta deja ya cargado el código de todas las páginas.
import app from "./.open-next/worker.js";

const SITE = "https://escuela.paumartifelip.com";
const AGENT = "escuela-despertador";
// Cloudflare reparte la web en varias copias: varias visitas a la vez y varias rondas para llegar a todas.
// /unete es ligera y prepara también la conexión con la base de datos. Unas 35.000 visitas al día: entra en el plan.
const VISITS = 8;
const ROUNDS = 3;
const PAUSE_MS = 19_000;

async function visit() {
  try {
    const r = await fetch(`${SITE}/unete`, { headers: { "user-agent": AGENT }, signal: AbortSignal.timeout(15_000) });
    await r.arrayBuffer();
  } catch {
    // Si una falla no pasa nada: en unos segundos se repite.
  }
}

const worker = {
  async fetch(request, env, ctx) {
    const res = await app.fetch(request, env, ctx);
    // Después de responder: carga el código de todas las páginas (solo la primera vez en cada copia)
    if (request.headers.get("user-agent") === AGENT) ctx.waitUntil(Promise.resolve(globalThis.__next_route_preloader?.("onDemand")).catch(() => {}));
    return res;
  },
  async scheduled(event, env, ctx) {
    // Los avisos por correo de la clase en directo (src/lib/eventos/avisos.ts): si toca alguno, sale en este minuto
    ctx.waitUntil(
      fetch(`${SITE}/api/cron/eventos`, { method: "POST", headers: { "user-agent": AGENT }, signal: AbortSignal.timeout(120_000) })
        .then((r) => { if (!r.ok) console.error("avisos de eventos", r.status); })
        .catch((e) => console.error("avisos de eventos", String(e))),
    );
    for (let i = 0; i < ROUNDS; i++) {
      if (i) await new Promise((r) => setTimeout(r, PAUSE_MS));
      await Promise.all(Array.from({ length: VISITS }, visit));
    }
  },
};

export default worker;
