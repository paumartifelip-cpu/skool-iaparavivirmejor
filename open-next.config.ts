// Adaptador de Next.js para Cloudflare. La web es dinámica (cada página depende de quién entra),
// así que no hace falta caché de páginas.
import { defineCloudflareConfig } from "@opennextjs/cloudflare";

export default defineCloudflareConfig({});
