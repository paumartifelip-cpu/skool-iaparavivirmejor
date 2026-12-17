import "server-only";

/**
 * Conexión con Stripe sin librerías: llamadas HTTP con la clave secreta (STRIPE_SECRET_KEY) y comprobación
 * de la firma de los avisos (STRIPE_WEBHOOK_SECRET). Funciona igual en Cloudflare que en local.
 * STRIPE_API_BASE solo sirve para las pruebas con un Stripe falso en local.
 */
const API = () => (process.env.STRIPE_API_BASE?.trim() || "https://api.stripe.com").replace(/\/+$/, "");

export const stripeReady = () => !!process.env.STRIPE_SECRET_KEY?.trim();

export class StripeError extends Error {
  constructor(
    message: string,
    public status: number,
    public code?: string,
  ) {
    super(message);
  }
}

/** Parámetros anidados en el formato de Stripe: a[b][0][c]=… */
function encode(params: Record<string, unknown>, prefix = "", out: string[] = []): string[] {
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null) continue;
    const key = prefix ? `${prefix}[${k}]` : k;
    if (Array.isArray(v)) v.forEach((x, i) => (typeof x === "object" && x !== null ? encode(x as Record<string, unknown>, `${key}[${i}]`, out) : out.push(`${encodeURIComponent(`${key}[${i}]`)}=${encodeURIComponent(String(x))}`)));
    else if (typeof v === "object") encode(v as Record<string, unknown>, key, out);
    else out.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(v))}`);
  }
  return out;
}

export async function stripe<T = Record<string, unknown>>(
  method: "GET" | "POST",
  path: string,
  params: Record<string, unknown> = {},
  idempotencyKey?: string,
): Promise<T> {
  const key = process.env.STRIPE_SECRET_KEY?.trim();
  if (!key) throw new StripeError("Falta STRIPE_SECRET_KEY", 500);
  const qs = encode(params).join("&");
  const url = `${API()}${path}${method === "GET" && qs ? `?${qs}` : ""}`;
  const headers: Record<string, string> = { Authorization: `Bearer ${key}` };
  if (method === "POST") headers["Content-Type"] = "application/x-www-form-urlencoded";
  if (idempotencyKey) headers["Idempotency-Key"] = idempotencyKey;
  let res: Response | undefined;
  // Un reintento si Stripe no contesta o da un error temporal (las peticiones POST llevan clave de idempotencia).
  for (let i = 0; i < 2; i++) {
    try {
      res = await fetch(url, { method, headers, body: method === "POST" ? qs : undefined, signal: AbortSignal.timeout(15000) });
      if (res.status < 500 && res.status !== 429) break;
    } catch (e) {
      if (i === 1) throw new StripeError(`Stripe no contesta: ${(e as Error).message}`, 503);
    }
  }
  const body = (await res!.json().catch(() => ({}))) as { error?: { message?: string; code?: string } } & T;
  if (!res!.ok) throw new StripeError(body.error?.message || `Stripe ${res!.status}`, res!.status, body.error?.code);
  return body;
}

// ---------- Precios ----------
export type Plan = "mensual" | "anual";
export const PLAN_LOOKUP: Record<Plan, string> = { mensual: "escuela_mensual", anual: "escuela_anual" };
export type PlanPrice = { plan: Plan; id: string; amount: number; currency: string; interval: "month" | "year" };

const g = globalThis as { __stripePrices?: { at: number; data: PlanPrice[] } };
const PRICES_KEY = "https://escuela-cache.internal/stripe-precios-v1";
/** Los dos precios de la escuela, buscados por su «lookup key» (si Pau cambia el precio en Stripe, aquí no hay que tocar nada). */
export async function planPrices(): Promise<PlanPrice[]> {
  if (g.__stripePrices && Date.now() - g.__stripePrices.at < 10 * 60_000) return g.__stripePrices.data;
  // En Cloudflare cada copia de la web dura poco y casi siempre empieza sin los precios: se guardan también en la
  // caché compartida de Cloudflare (son públicos), y así «Apúntate» no espera a Stripe en cada visita.
  const edge = (globalThis as { caches?: { default?: Cache } }).caches?.default;
  const shared = await edge?.match(PRICES_KEY).then((r) => (r ? (r.json() as Promise<PlanPrice[]>) : null)).catch(() => null);
  if (shared?.length) {
    g.__stripePrices = { at: Date.now(), data: shared };
    return shared;
  }
  const r = await stripe<{ data: { id: string; lookup_key: string; unit_amount: number; currency: string; recurring: { interval: "month" | "year" } }[] }>(
    "GET",
    "/v1/prices",
    { lookup_keys: Object.values(PLAN_LOOKUP), active: true },
  );
  const data = (Object.keys(PLAN_LOOKUP) as Plan[])
    .map((plan) => {
      const p = r.data.find((x) => x.lookup_key === PLAN_LOOKUP[plan]);
      return p ? { plan, id: p.id, amount: p.unit_amount, currency: p.currency, interval: p.recurring.interval } : null;
    })
    .filter((x): x is PlanPrice => !!x);
  g.__stripePrices = { at: Date.now(), data };
  if (edge && data.length)
    await edge.put(PRICES_KEY, new Response(JSON.stringify(data), { headers: { "content-type": "application/json", "cache-control": "public, max-age=600" } })).catch(() => {});
  return data;
}

export const planOfPrice = async (priceId: string | undefined | null): Promise<Plan | null> =>
  (await planPrices().catch(() => [])).find((p) => p.id === priceId)?.plan ?? null;

// ---------- Firma de los avisos (webhooks) ----------
const enc = new TextEncoder();
async function hmac(secret: string, data: string) {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(data)));
  return Array.from(sig, (b) => b.toString(16).padStart(2, "0")).join("");
}
function sameText(a: string, b: string) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

/** Comprueba que el aviso viene de Stripe (firma HMAC con el secreto del webhook) y que no es viejo (5 minutos). */
export async function verifyWebhook(payload: string, header: string | null, toleranceSec = 300): Promise<boolean> {
  const secret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
  if (!secret || !header) return false;
  const parts = header.split(",").map((p) => p.trim().split("=") as [string, string]);
  const t = Number(parts.find(([k]) => k === "t")?.[1]);
  const sigs = parts.filter(([k]) => k === "v1").map(([, v]) => v);
  if (!t || !sigs.length || Math.abs(Date.now() / 1000 - t) > toleranceSec) return false;
  const expected = await hmac(secret, `${t}.${payload}`);
  return sigs.some((s) => sameText(s, expected));
}
