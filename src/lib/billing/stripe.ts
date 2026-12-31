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
export type PlanPrice = { plan: Plan; id: string; product: string; amount: number; currency: string; interval: "month" | "year" };

const g = globalThis as { __stripePrices?: { at: number; data: PlanPrice[] } };
const PRICES_KEY = "https://escuela-cache.internal/stripe-precios-v2";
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
  const r = await stripe<{ data: { id: string; product: string; lookup_key: string; unit_amount: number; currency: string; recurring: { interval: "month" | "year" } }[] }>(
    "GET",
    "/v1/prices",
    { lookup_keys: Object.values(PLAN_LOOKUP), active: true },
  );
  const data = (Object.keys(PLAN_LOOKUP) as Plan[])
    .map((plan) => {
      const p = r.data.find((x) => x.lookup_key === PLAN_LOOKUP[plan]);
      return p ? { plan, id: p.id, product: p.product, amount: p.unit_amount, currency: p.currency, interval: p.recurring.interval } : null;
    })
    .filter((x): x is PlanPrice => !!x);
  g.__stripePrices = { at: Date.now(), data };
  if (edge && data.length)
    await edge.put(PRICES_KEY, new Response(JSON.stringify(data), { headers: { "content-type": "application/json", "cache-control": "public, max-age=600" } })).catch(() => {});
  return data;
}

export const planOfPrice = async (priceId: string | undefined | null): Promise<Plan | null> =>
  (await planPrices().catch(() => [])).find((p) => p.id === priceId)?.plan ?? null;

// ---------- Cupones ----------
type StripeCoupon = {
  id: string;
  name?: string | null;
  /** plan: «mensual» o «anual» si el cupón es solo para uno (los dos son el mismo producto y Stripe no los distingue) */
  metadata?: { plan?: string } | null;
  valid: boolean;
  amount_off: number | null;
  percent_off: number | null;
  currency: string | null;
  duration: "forever" | "once" | "repeating";
  duration_in_months: number | null;
  applies_to?: { products: string[] };
};
type StripePromo = {
  id: string;
  code: string;
  active: boolean;
  customer: string | null;
  created?: number;
  expires_at?: number | null;
  max_redemptions?: number | null;
  times_redeemed?: number;
  // Según la versión de Stripe, el cupón viene en un sitio o en otro
  coupon?: string | { id: string };
  promotion?: { coupon: string | { id: string } | null };
  restrictions?: { minimum_amount: number | null };
};
/** Cuánto se paga con el cupón en cada plan (solo los planes en los que vale) y durante cuántos meses (null: para siempre; 0: solo el primer pago). */
export type Coupon = { id: string; code: string; amounts: Partial<Record<Plan, number>>; months: number | null };

const couponId = (promo: StripePromo) => {
  const ref = promo.promotion?.coupon ?? promo.coupon;
  return typeof ref === "string" ? ref : ref?.id;
};
const readCoupon = (id: string) => stripe<StripeCoupon>("GET", `/v1/coupons/${encodeURIComponent(id)}`, { expand: ["applies_to"] });
const monthsOf = (c: StripeCoupon) => (c.duration === "forever" ? null : c.duration === "once" ? 0 : (c.duration_in_months ?? 0));
/** Lo que se paga en cada plan con ese cupón. Vacío: no vale para la escuela. */
function couponAmounts(c: StripeCoupon, promo: StripePromo, prices: PlanPrice[]): Coupon["amounts"] {
  const amounts: Coupon["amounts"] = {};
  for (const p of prices) {
    if (c.applies_to && !c.applies_to.products.includes(p.product)) continue;
    if (c.metadata?.plan && c.metadata.plan !== p.plan) continue;
    if ((promo.restrictions?.minimum_amount ?? 0) > p.amount) continue;
    if (c.percent_off) amounts[p.plan] = p.amount - Math.round((p.amount * c.percent_off) / 100);
    // Un descuento fijo que se come el precio entero es de otro plan: no puede dejar gratis el mensual
    else if (c.amount_off && c.currency === p.currency && c.amount_off < p.amount) amounts[p.plan] = p.amount - c.amount_off;
  }
  return amounts;
}

/** Busca un cupón por el código que escribe la persona. null: no existe, ha caducado o no es para la escuela (en la misma cuenta se venden otras cosas). */
export async function findCoupon(code: string): Promise<Coupon | null> {
  const promo = (await stripe<{ data: StripePromo[] }>("GET", "/v1/promotion_codes", { code, active: true, limit: 1 })).data[0];
  if (!promo?.active || promo.customer) return null;
  const id = couponId(promo);
  if (!id) return null;
  const [c, prices] = await Promise.all([readCoupon(id), planPrices()]);
  if (!c.valid) return null;
  const amounts = couponAmounts(c, promo, prices);
  if (!Object.keys(amounts).length) return null;
  return { id: promo.id, code: promo.code, amounts, months: monthsOf(c) };
}

export type CouponRow = Coupon & { name: string; uses: number; max: number | null; until: number | null };
/** Los cupones de la escuela que funcionan ahora, del más caro al más barato (/members/cupones). Los de otras cosas que se venden en la misma cuenta no salen. */
export async function listCoupons(): Promise<{ rows: CouponRow[]; prices: PlanPrice[] }> {
  const [list, prices] = await Promise.all([stripe<{ data: StripePromo[] }>("GET", "/v1/promotion_codes", { active: true, limit: 100 }), planPrices()]);
  const promos = list.data.filter((p) => !p.customer);
  const ids = [...new Set(promos.map(couponId).filter((x): x is string => !!x))];
  // Uno borrado en Stripe da error: ese se salta y los demás salen
  const coupons = new Map((await Promise.all(ids.map((id) => readCoupon(id).catch((e: StripeError) => { if (e.status === 404) return null; throw e; })))).filter((c): c is StripeCoupon => !!c).map((c) => [c.id, c]));
  const rows: CouponRow[] = [];
  for (const p of promos) {
    const c = coupons.get(couponId(p) ?? "");
    const amounts = c ? couponAmounts(c, p, prices) : {};
    if (!c?.valid || !Object.keys(amounts).length) continue;
    rows.push({ id: p.id, code: p.code, amounts, months: monthsOf(c), name: c.name || p.code, uses: p.times_redeemed ?? 0, max: p.max_redemptions ?? null, until: p.expires_at ?? null });
  }
  // Por lo que se paga al mes (el anual, repartido en 12)
  const perMonth = (c: CouponRow) => c.amounts.mensual ?? (c.amounts.anual ?? 0) / 12;
  rows.sort((a, b) => perMonth(b) - perMonth(a));
  return { rows, prices };
}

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
