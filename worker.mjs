// Entrada de la web en Cloudflare: la que genera OpenNext más un «despertador».
// Cuando pasa un rato sin visitas, Cloudflare apaga la web y quien entra después espera 1 s o más a que arranque.
// Cada minuto (ver «triggers» en wrangler.jsonc) la web se visita a sí misma para estar siempre despierta,
// y /api/health deja cargadas todas las páginas para que la primera visita a cada una también sea rápida.
import app from "./.open-next/worker.js";

const SITE = "https://escuela.paumartifelip.com";
// Varias visitas a la vez: Cloudflare reparte la web en varias copias y así se despiertan todas, no solo una.
const PATHS = ["/api/health", "/unete", "/api/health", "/login", "/api/health", "/unete", "/api/health", "/login"];

async function visit(path) {
  try {
    const r = await fetch(SITE + path, { headers: { "user-agent": "escuela-despertador" }, signal: AbortSignal.timeout(15000) });
    await r.arrayBuffer();
  } catch {
    // Si una falla no pasa nada: dentro de un minuto se repite.
  }
}

const worker = {
  fetch: app.fetch,
  async scheduled() {
    await Promise.all(PATHS.map(visit));
  },
};

export default worker;
