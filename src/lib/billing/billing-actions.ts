"use server";

import { trioCoupon } from "@/lib/billing/trio";
import { headers } from "next/headers";
import { createSession, getCurrentUser } from "@/lib/auth/auth";
import { audit } from "@/lib/auth/audit";
import { clientIp } from "@/lib/auth/client-ip";
import { hashPassword, passwordProblem } from "@/lib/auth/password";
import { db } from "@/lib/core/db";
import { ENV_URL } from "@/lib/core/site-url";
import { completeCheckout, completePendingFor, isActiveStatus, membershipOf } from "@/lib/billing/membership";
import { findCoupon, planPrices, stripe, stripeReady, StripeError, type Plan } from "@/lib/billing/stripe";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PER_IP_HOUR = 40;
/** Cupones que se pueden probar por conexión cada hora: que nadie los adivine a base de probar. */
const COUPONS_PER_IP_HOUR = 60;

/** La dirección de la web tal como la ve el alumno (para volver de Stripe al sitio correcto). */
async function site() {
  if (ENV_URL) return ENV_URL;
  const h = await headers();
  const host = h.get("x-forwarded-host") || h.get("host") || "localhost:3000";
  const proto = h.get("x-forwarded-proto") || (/^(localhost|127\.0\.0\.1)(:|$)/.test(host) ? "http" : "https");
  return `${proto}://${host}`;
}

export type CheckoutResult = { url: string } | { error: string; login?: boolean };

const SORRY = "No se ha podido abrir el pago. Vuelve a probar en un momento.";

async function createCheckout(o: { plan: Plan; email: string; name: string; userId?: string; customer?: string | null; promo?: string }) {
  const prices = await planPrices();
  const price = prices.find((p) => p.plan === o.plan);
  if (!price) throw new StripeError("No encuentro el precio en Stripe", 500);
  const base = await site();
  return stripe<{ id: string; url: string }>(
    "POST",
    "/v1/checkout/sessions",
    {
      mode: "subscription",
      line_items: [{ price: price.id, quantity: 1 }],
      ...(o.customer ? { customer: o.customer } : { customer_email: o.email }),
      client_reference_id: o.userId,
      metadata: { name: o.name, plan: o.plan, user_id: o.userId },
      subscription_data: { metadata: { app: "escuela", plan: o.plan, user_id: o.userId } },
      // Con el cupón ya comprobado en «Apúntate», Stripe lo recibe puesto (no admite las dos cosas a la vez)
      ...(o.promo ? { discounts: [{ promotion_code: o.promo }] } : { allow_promotion_codes: true }),
      billing_address_collection: "auto",
      locale: "es",
      success_url: `${base}/bienvenida?s={CHECKOUT_SESSION_ID}`,
      cancel_url: `${base}/apuntate?plan=${o.plan}&cancelado=1`,
    },
  );
}

export type CouponResult = { code: string; amounts: Partial<Record<Plan, number>>; months: number | null; trio: boolean } | { error: string; later?: boolean };
const cleanCoupon = (x: unknown) => (typeof x === "string" ? x : "").replace(/\s+/g, "").toUpperCase().slice(0, 60);
const NO_COUPON = "Ese cupón no funciona. Míralo bien: puede faltar una letra o haber caducado. Si no lo encuentras, bórralo y sigue sin él.";

/** «¿Tienes un cupón?» (Pau, 30-12-2026): cuánto se paga con él, para verlo antes de tocar «Pagar». Abierta a cualquiera, sin sesión. */
export async function checkCoupon(raw: string): Promise<CouponResult> {
  const code = cleanCoupon(raw);
  if (!code) return { error: "Escribe tu cupón." };
  if (!/^[A-Z0-9-]+$/.test(code)) return { error: NO_COUPON };
  const key = `cupon:${clientIp(await headers())}`;
  await db.prepare("INSERT INTO rate_hits (key) VALUES (?)").run(key);
  const { n } = (await db.prepare("SELECT COUNT(*) AS n FROM rate_hits WHERE key = ? AND at >= datetime('now', '-3600 seconds')").get(key)) as { n: number };
  if (n > COUPONS_PER_IP_HOUR) return { error: "Demasiados intentos seguidos desde aquí. Espera un rato y vuelve a probar." };
  try {
    const c = await findCoupon(code);
    return c ? { code: c.code, amounts: c.amounts, months: c.months, trio: (await trioCoupon())?.promo === c.id } : { error: NO_COUPON };
  } catch (e) {
    console.error("[stripe] cupón", (e as Error).message);
    return { error: "Ahora no podemos comprobar tu cupón. Prueba otra vez o ponlo en la página de pago, donde dice «Añadir código promocional».", later: true };
  }
}

/**
 * Quien todavía no es alumno: nombre, email, contraseña y plan. Se guarda lo que ha escrito y se le manda a pagar
 * a Stripe. Cuando vuelva pagado, la cuenta ya está creada con esa contraseña y entra directamente.
 */
export async function startCheckout(_prev: CheckoutResult | null, form: FormData): Promise<CheckoutResult> {
  if (await getCurrentUser()) return { error: "Ya has entrado. Ve a «Mi suscripción» desde tu foto." };
  if (!stripeReady()) return { error: "Los pagos todavía no están activados. Escríbele a Pau." };
  // Sin casilla trampa: el autocompletado de Chrome la rellenaba y echaba a personas de verdad. De los robots se ocupa PER_IP_HOUR.
  const plan: Plan = form.get("plan") === "anual" ? "anual" : "mensual";
  const name = String(form.get("name") ?? "").trim().replace(/\s+/g, " ").slice(0, 80);
  const email = String(form.get("email") ?? "").trim().toLowerCase().replace(/\s+/g, "").slice(0, 200);
  const password = String(form.get("password") ?? "").trim();
  if (!name) return { error: "Escribe tu nombre." };
  if (!EMAIL.test(email)) return { error: "Ese email no parece correcto. Revísalo (por ejemplo: nombre@gmail.com)." };
  const weak = passwordProblem(password, email);
  if (weak) return { error: weak };
  if (!form.get("acepto")) return { error: "Marca la casilla de las condiciones para seguir." };

  const ip = clientIp(await headers());
  const key = `pago:${ip}`;
  await db.prepare("INSERT INTO rate_hits (key) VALUES (?)").run(key);
  const { n } = (await db.prepare("SELECT COUNT(*) AS n FROM rate_hits WHERE key = ? AND at >= datetime('now', '-3600 seconds')").get(key)) as { n: number };
  if (n > PER_IP_HOUR) return { error: "Demasiados intentos seguidos desde aquí. Espera un rato y vuelve a probar." };

  // Ya pagó hace un momento y ha vuelto atrás (el aviso de Stripe aún no ha llegado): se termina su alta, sin cobrarle otra vez
  await completePendingFor(email);
  const existing = (await db.prepare("SELECT id, access, sub_status FROM users WHERE email = ?").get(email)) as
    | { id: string; access: string; sub_status: string | null }
    | undefined;
  if (existing) {
    if (existing.access !== "pago" || isActiveStatus(existing.sub_status))
      return { error: "Ya eres alumno con ese email. Entra con tu contraseña.", login: true };
    return { error: "Ya tienes una cuenta con ese email. Entra con tu contraseña y desde ahí renuevas tu suscripción.", login: true };
  }

  try {
    const code = cleanCoupon(form.get("cupon"));
    const coupon = code ? await findCoupon(code) : null;
    if (code && coupon?.amounts[plan] === undefined) return { error: "Tu cupón ya no funciona con este plan. Quítalo o prueba con otro." };
    const cs = await createCheckout({ plan, email, name, promo: coupon?.id });
    await db
      .prepare(
        `INSERT INTO stripe_checkouts (session_id, email, name, password_hash, plan) VALUES (?, ?, ?, ?, ?)
         ON CONFLICT (session_id) DO UPDATE SET name = excluded.name, password_hash = excluded.password_hash, plan = excluded.plan`,
      )
      .run(cs.id, email, name, hashPassword(password), plan);
    return { url: cs.url };
  } catch (e) {
    console.error("[stripe] checkout", (e as Error).message);
    return { error: SORRY };
  }
}

/** Un alumno con cuenta cuya suscripción ha terminado (o que nunca pagó): vuelve a suscribirse. */
export async function renewCheckout(plan: string): Promise<CheckoutResult> {
  const user = await getCurrentUser();
  if (!user) return { error: "Entra primero con tu email y contraseña.", login: true };
  if (!stripeReady()) return { error: "Los pagos todavía no están activados. Escríbele a Pau." };
  // Antes de abrir otro pago: si el anterior ya está pagado, se le activa ahora; si no, se caduca (que no pague dos veces)
  await completePendingFor(user.email, true);
  const m = await membershipOf(user.id);
  if (isActiveStatus(m.status)) return { error: "Tu suscripción ya está activa. Recarga la página para entrar." };
  try {
    const cs = await createCheckout({ plan: plan === "anual" ? "anual" : "mensual", email: user.email, name: user.name, userId: user.id, customer: m.customer });
    await db
      .prepare("INSERT INTO stripe_checkouts (session_id, email, name, plan, user_id) VALUES (?, ?, ?, ?, NULL) ON CONFLICT DO NOTHING")
      .run(cs.id, user.email, user.name, plan === "anual" ? "anual" : "mensual");
    return { url: cs.url };
  } catch (e) {
    console.error("[stripe] renew", (e as Error).message);
    return { error: SORRY };
  }
}

/** El portal de Stripe: cambiar tarjeta, ver facturas, pasar a anual o cancelar. */
export async function openPortal(): Promise<CheckoutResult> {
  const user = await getCurrentUser();
  if (!user) return { error: "Entra primero.", login: true };
  const m = await membershipOf(user.id);
  if (!m.customer) return { error: "Todavía no tienes ninguna suscripción." };
  try {
    const p = await stripe<{ url: string }>("POST", "/v1/billing_portal/sessions", { customer: m.customer, return_url: `${await site()}/suscripcion`, locale: "es" });
    await audit(user.id, "portal-stripe");
    return { url: p.url };
  } catch (e) {
    console.error("[stripe] portal", (e as Error).message);
    return { error: "No se ha podido abrir. Vuelve a probar en un momento." };
  }
}

export type FinishResult = { go: string } | { wait: true } | { login: true; email: string } | { error: string };

/**
 * Al volver de Stripe: confirma el pago y, si este pago ha creado la cuenta, entra directamente (una sola vez
 * y en las primeras 24 horas: el enlace de vuelta no sirve para entrar más tarde ni desde otro sitio).
 */
export async function finishCheckout(sessionId: string): Promise<FinishResult> {
  if (typeof sessionId !== "string" || !/^cs_[A-Za-z0-9_]{6,200}$/.test(sessionId)) return { error: "Este enlace no es válido." };
  let done: Awaited<ReturnType<typeof completeCheckout>>;
  try {
    done = await completeCheckout(sessionId);
  } catch (e) {
    console.error("[stripe] finish", (e as Error).message);
    return { wait: true };
  }
  if (!done) return { wait: true };
  const me = await getCurrentUser();
  if (me?.id === done.userId) {
    // Ya había elegido cómo aprender (vuelve a suscribirse): directo a lo suyo, sin volver a preguntar.
    const vm = ((await db.prepare("SELECT view_mode FROM users WHERE id = ?").get(me.id)) as { view_mode: string | null } | undefined)?.view_mode;
    return { go: vm === "master" || vm === "aventura" ? "/inicio" : "/elige" };
  }
  const row = (await db.prepare("SELECT email, created_user, login_used_at, created_at FROM stripe_checkouts WHERE session_id = ?").get(sessionId)) as
    | { email: string; created_user: number; login_used_at: string | null; created_at: string }
    | undefined;
  const fresh = row && Date.now() - Date.parse(row.created_at.replace(" ", "T") + "Z") < 24 * 36e5;
  if (row && done.created && !row.login_used_at && fresh) {
    const r = await db.prepare("UPDATE stripe_checkouts SET login_used_at = datetime('now') WHERE session_id = ? AND login_used_at IS NULL").run(sessionId);
    if (r.changes > 0) {
      await createSession(done.userId);
      await audit(done.userId, "entrar-tras-pago");
      return { go: "/elige" };
    }
  }
  return { login: true, email: row?.email ?? "" };
}
