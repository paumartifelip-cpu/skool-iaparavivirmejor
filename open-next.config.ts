// Adaptador de Next.js para Cloudflare. La web es dinámica (cada página depende de quién entra),
// así que no hace falta caché de páginas.
import { defineCloudflareConfig } from "@opennextjs/cloudflare";

// «onWarmerEvent»: las páginas no se cargan todas en la visita de un alumno, sino cuando lo pide /api/health
// (el despertador de worker.mjs lo llama cada minuto).
export default defineCloudflareConfig({ routePreloadingBehavior: "onWarmerEvent" });
