import "server-only";

const onWorkers = typeof navigator !== "undefined" && navigator.userAgent === "Cloudflare-Workers";

/**
 * IP real del visitante.
 * - En Cloudflare: la cabecera CF-Connecting-IP la pone Cloudflare y nadie la puede falsificar.
 * - Detrás de otro proxy (nginx, Caddy…): la última IP de X-Forwarded-For es la que añade nuestro proxy; las
 *   anteriores las puede escribir cualquiera. Con TRUSTED_PROXIES=n se toma la n-ésima empezando por el final.
 * Con IPv6, la red (/64) y no la dirección entera: una sola casa o móvil tiene millones de direcciones y los topes no servirían.
 */
export const clientIp = (h: Headers) => network(address(h));

export function network(ip: string): string {
  if (!ip.includes(":") || ip.includes(".")) return ip;
  const [head, tail] = ip.toLowerCase().split("::").map((x) => (x ? x.split(":") : []));
  const all = tail ? [...head, ...Array<string>(Math.max(0, 8 - head.length - tail.length)).fill("0"), ...tail] : head;
  return `${all.slice(0, 4).map((x) => x.replace(/^0+(?=.)/, "")).join(":")}::/64`;
}

function address(h: Headers): string {
  if (onWorkers) return h.get("cf-connecting-ip") || "desconocida";
  const list = (h.get("x-forwarded-for") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  const hops = Math.max(1, Number(process.env.TRUSTED_PROXIES) || 1);
  return (list.length ? list[Math.max(0, list.length - hops)] : h.get("x-real-ip")) || "local";
}
