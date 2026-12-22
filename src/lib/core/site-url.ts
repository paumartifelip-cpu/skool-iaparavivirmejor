/** La dirección buena de la escuela. */
export const OFFICIAL_URL = "https://escuela.paumartifelip.com";

/**
 * Lo que diga NEXT_PUBLIC_SITE_URL, sin la barra final. La dirección antigua (…workers.dev) no vale: Cloudflare la
 * tenía guardada para construir la web, y las vistas previas de LinkedIn y WhatsApp apuntaban a ella.
 */
const raw = (process.env.NEXT_PUBLIC_SITE_URL ?? "").trim().replace(/\/+$/, "");
export const ENV_URL = /\.workers\.dev$/.test(raw) ? OFFICIAL_URL : raw;
