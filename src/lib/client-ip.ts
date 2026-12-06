import "server-only";

const onWorkers = typeof navigator !== "undefined" && navigator.userAgent === "Cloudflare-Workers";

/**
 * IP real del visitante.
 * - En Cloudflare: la cabecera CF-Connecting-IP la pone Cloudflare y nadie la puede falsificar.
 * - Detrás de otro proxy (nginx, Caddy…): la última IP de X-Forwarded-For es la que añade nuestro proxy; las
 *   anteriores las puede escribir cualquiera. Con TRUSTED_PROXIES=n se toma la n-ésima empezando por el final.
 */
export function clientIp(h: Headers): string {
  if (onWorkers) return h.get("cf-connecting-ip") || "desconocida";
  const list = (h.get("x-forwarded-for") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  const hops = Math.max(1, Number(process.env.TRUSTED_PROXIES) || 1);
  return (list.length ? list[Math.max(0, list.length - hops)] : h.get("x-real-ip")) || "local";
}
