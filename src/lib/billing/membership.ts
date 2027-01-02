import "server-only";
import { audit } from "@/lib/auth/audit";
import { trioCoupon } from "@/lib/billing/trio";
import { db, newId, tx } from "@/lib/core/db";
import { sendWelcomeEmail } from "@/lib/core/email";
import { planOfPrice, planPrices, stripe, type Plan } from "@/lib/billing/stripe";

/**
 * La membresía de cada alumno según Stripe. La verdad siempre la tiene Stripe: cada aviso vuelve a leer la
 * suscripción entera (así da igual el orden en que lleguen los avisos o si llega alguno repetido).
 */

/** Con estos estados se entra. «past_due» = el cobro ha fallado y Stripe lo está reintentando: no se corta todavía. */
export const ACTIVE = new Set(["active", "trialing", "past_due"]);
export const isActiveStatus = (s: string | null | undefined) => !!s && ACTIVE.has(s);


type StripeSub = {
  id: string;
  status: string;
  customer: string | { id: string };
  cancel_at_period_end: boolean;
  current_period_end?: number;
  metadata?: Record<string, string>;
  items: { data: { price: { id: string }; current_period_end?: number }[] };
};
type StripeCheckout = {
  id: string;
  status: string;
  payment_status: string;
  mode: string;
  customer: string | { id: string } | null;
  subscription: string | StripeSub | null;
  customer_details?: { email?: string | null; name?: string | null } | null;
  metadata?: Record<string, string>;
  discounts?: { promotion_code?: string | { id: string } | null }[] | null;
};

const idOf = (x: string | { id: string } | null | undefined) => (typeof x === "string" ? x : (x?.id ?? null));
const iso = (sec?: number) => (sec ? new Date(sec * 1000).toISOString().slice(0, 19).replace("T", " ") : null);

/**
 * ¿Es una suscripción de la escuela? En la misma cuenta de Stripe se venden otras cosas (Rumbo) y Stripe manda aquí los
 * avisos de todas: sin esto, quien comprara otra cosa entraría en la escuela, o al cancelarla perdería su acceso.
 * Es nuestra si lleva la marca de la web o uno de nuestros dos precios. Si Stripe no contesta, falla y se reintenta.
 */
async function isSchoolSub(sub: StripeSub | null | undefined): Promise<boolean> {
  if (!sub) return false;
  if (sub.metadata?.app) return sub.metadata.app === "escuela";
  const ours = new Set((await planPrices()).map((p) => p.id));
  return sub.items?.data?.some((i) => ours.has(i.price.id)) ?? false;
}

/** Guarda el estado de una suscripción en la cuenta del alumno (buscado por cliente de Stripe o por la marca de la web). */
export async function applySubscription(sub: StripeSub, userIdHint?: string | null): Promise<string | null> {
  const customer = idOf(sub.customer);
  const byMeta = sub.metadata?.user_id || userIdHint || null;
  const row = ((byMeta && (await db.prepare("SELECT id, sub_id FROM users WHERE id = ?").get(byMeta))) ||
    (customer && (await db.prepare("SELECT id, sub_id FROM users WHERE stripe_customer = ?").get(customer)))) as { id: string; sub_id: string | null } | undefined;
  if (!row) return null;
  // La que ya tiene apuntada es de la escuela seguro; otra, solo si lo es de verdad
  if (row.sub_id !== sub.id && !(await isSchoolSub(sub))) return null;
  // Si el alumno tiene otra suscripción activa más nueva, una vieja que se cancela no le quita el acceso
  if (row.sub_id && row.sub_id !== sub.id && !isActiveStatus(sub.status)) {
    const cur = (await db.prepare("SELECT sub_status FROM users WHERE id = ?").get(row.id)) as { sub_status: string | null };
    if (isActiveStatus(cur.sub_status)) return row.id;
  }
  // «access» no se toca aquí: lo pone en «pago» el propio pago (completeCheckout) y Pau puede pasarlo a «libre».
  // Si un aviso de Stripe lo volviera a «pago», quien tiene acceso libre se quedaría fuera al cancelar.
  const item = sub.items?.data?.[0];
  const plan: Plan | null = await planOfPrice(item?.price?.id);
  await db
    .prepare(
      `UPDATE users SET stripe_customer = COALESCE(?, stripe_customer), sub_id = ?, sub_status = ?,
         sub_plan = COALESCE(?, sub_plan), sub_until = ?, sub_cancel = ? WHERE id = ?`,
    )
    .run(customer, sub.id, sub.status, plan, iso(item?.current_period_end ?? sub.current_period_end), sub.cancel_at_period_end ? 1 : 0, row.id);
  return row.id;
}

/** Vuelve a leer una suscripción en Stripe y la guarda. */
export async function refreshSubscription(subId: string, userIdHint?: string | null) {
  const sub = await stripe<StripeSub>("GET", `/v1/subscriptions/${encodeURIComponent(subId)}`);
  return applySubscription(sub, userIdHint);
}

/**
 * Un pago terminado: crea la cuenta (con el nombre y la contraseña que puso en la web) o la encuentra, y le
 * activa la membresía. Se puede llamar varias veces (aviso de Stripe y vuelta del alumno): solo hace el trabajo una vez.
 * Devuelve la cuenta y si la ha creado este pago (solo entonces se puede entrar directamente).
 */
export async function completeCheckout(sessionId: string): Promise<{ userId: string; created: boolean } | null> {
  const cs = await stripe<StripeCheckout>("GET", `/v1/checkout/sessions/${encodeURIComponent(sessionId)}`, { expand: ["subscription"] });
  if (cs.mode !== "subscription" || cs.status !== "complete" || (cs.payment_status !== "paid" && cs.payment_status !== "no_payment_required")) return null;

  // Un pago que no se empezó en la web de la escuela solo cuenta si es de la escuela
  if (!(await db.prepare("SELECT 1 FROM stripe_checkouts WHERE session_id = ?").get(cs.id))) {
    const sub = typeof cs.subscription === "string" ? await stripe<StripeSub>("GET", `/v1/subscriptions/${encodeURIComponent(cs.subscription)}`) : cs.subscription;
    if (!(await isSchoolSub(sub))) return null;
  }

  // ¿Ha pagado con el cupón del 3x2? Lo dice Stripe: da igual si lo puso en «Apúntate» o en la página de pago
  const trio = cs.discounts?.length ? await trioCoupon() : null;
  const inTrio = !!trio && cs.discounts!.some((d) => idOf(d.promotion_code) === trio.promo);

  const userId = await tx(async () => {
    const pending = (await db.prepare("SELECT * FROM stripe_checkouts WHERE session_id = ?").get(cs.id)) as
      | { email: string; name: string; password_hash: string | null; user_id: string | null; created_user: number }
      | undefined;
    if (pending?.user_id) return { userId: pending.user_id, created: !!pending.created_user, fresh: false };

    const email = (pending?.email || cs.customer_details?.email || "").trim().toLowerCase();
    // Sin nombre: «Alumno», nunca un trozo del email (el nombre lo ven los demás).
    const name = (pending?.name || cs.metadata?.name || cs.customer_details?.name || "Alumno").slice(0, 80);
    const metaUser = cs.metadata?.user_id || null;
    let found = ((metaUser && (await db.prepare("SELECT id FROM users WHERE id = ?").get(metaUser))) ||
      (email && (await db.prepare("SELECT id FROM users WHERE email = ?").get(email)))) as { id: string } | undefined;
    let created = false;
    if (!found) {
      if (!email) return null;
      const id = newId();
      // Sin contraseña elegida (no debería pasar): una imposible; entrará con «Enlace para entrar».
      await db
        .prepare("INSERT INTO users (id, email, name, password_hash, role, access) VALUES (?, ?, ?, ?, 'member', 'pago')")
        .run(id, email, name, pending?.password_hash || `!sin-clave-${newId()}`);
      found = { id };
      created = true;
    }
    await db
      .prepare("UPDATE users SET access = 'pago', stripe_customer = COALESCE(?, stripe_customer), trio_wait = ? WHERE id = ?")
      .run(idOf(cs.customer), inTrio ? 1 : 0, found.id);
    // Con el 3x2 se queda esperando a sus compañeros; con un pago normal ya no espera a nadie
    if (inTrio) await db.prepare("INSERT INTO trios (user_id) VALUES (?) ON CONFLICT (user_id) DO UPDATE SET grupo = NULL, at = datetime('now'), ok_at = NULL").run(found.id);
    else await db.prepare("DELETE FROM trios WHERE user_id = ?").run(found.id);
    if (pending)
      await db
        .prepare("UPDATE stripe_checkouts SET user_id = ?, created_user = ?, completed_at = datetime('now'), password_hash = NULL WHERE session_id = ?")
        .run(found.id, created ? 1 : 0, cs.id);
    else
      await db
        .prepare("INSERT INTO stripe_checkouts (session_id, email, name, plan, user_id, created_user, completed_at) VALUES (?, ?, ?, ?, ?, ?, datetime('now')) ON CONFLICT DO NOTHING")
        .run(cs.id, email, name, cs.metadata?.plan === "anual" ? "anual" : "mensual", found.id, created ? 1 : 0);
    return { userId: found.id, created, fresh: true };
  }, "checkout:" + cs.id);
  if (!userId) return null;

  if (cs.subscription) {
    if (typeof cs.subscription === "string") await refreshSubscription(cs.subscription, userId.userId);
    else await applySubscription(cs.subscription, userId.userId);
  }
  if (userId.fresh) await audit(userId.userId, userId.created ? "alta-con-pago" : "pago-membresia", cs.id);
  // En el 3x2 la bienvenida («ya puedes entrar») le llega cuando Pau valida a los tres (trio-actions.ts)
  if (userId.fresh && userId.created && !inTrio) {
    // Correo de bienvenida (Pau, 17-12-2026), solo a quien estrena cuenta. Si falla no pasa nada.
    const u = (await db.prepare("SELECT email, name FROM users WHERE id = ?").get(userId.userId)) as { email: string; name: string } | undefined;
    if (u) await sendWelcomeEmail(u.email, u.name).catch(() => false);
  }
  return { userId: userId.userId, created: userId.created };
}

/**
 * Para la entrada: alguien que acaba de pagar y entra antes de que llegue el aviso de Stripe (o si el aviso
 * nunca llega, por ejemplo tras cambiar de dominio). Si ese email tiene un pago reciente sin terminar, se le
 * pregunta a Stripe y, si está pagado, se termina en ese momento (cuenta nueva o renovación). Devuelve si había alguno pagado.
 * `expire`: los que siguen sin pagar se caducan en Stripe, para que nadie pague dos veces con dos pestañas abiertas.
 */
export async function completePendingFor(email: string, expire = false): Promise<boolean> {
  const rows = (await db
    .prepare(
      "SELECT session_id FROM stripe_checkouts WHERE email = ? AND user_id IS NULL AND created_at >= datetime('now', '-7 days') ORDER BY created_at DESC LIMIT 3",
    )
    .all(email)) as { session_id: string }[];
  let done = false;
  for (const r of rows) {
    try {
      if (await completeCheckout(r.session_id)) done = true;
      else if (expire) await stripe("POST", `/v1/checkout/sessions/${encodeURIComponent(r.session_id)}/expire`).catch(() => {});
    } catch (e) {
      console.error("[stripe] completar al entrar", (e as Error).message);
    }
  }
  return done;
}

/** ¿Se le va a volver a cobrar? (suscripción activa y sin cancelar) */
export async function stillCharged(userId: string): Promise<boolean> {
  const r = (await db.prepare("SELECT sub_status, sub_cancel FROM users WHERE id = ?").get(userId)) as { sub_status: string | null; sub_cancel: number } | undefined;
  return !!r && isActiveStatus(r.sub_status) && !r.sub_cancel;
}

export type Membership = {
  access: "libre" | "pago";
  status: string | null;
  plan: string | null;
  until: string | null;
  cancel: boolean;
  customer: string | null;
  /** Prueba gratis: hasta cuándo (null si no ha venido con un enlace de prueba). */
  trialUntil: string | null;
  /** Lo que tiene hasta trialUntil ya lo pagó en Skool (no es una prueba gratis). */
  skool: boolean;
};
export async function membershipOf(userId: string): Promise<Membership> {
  const r = (await db.prepare("SELECT access, sub_status, sub_plan, sub_until, sub_cancel, stripe_customer, trial_until, trial_kind FROM users WHERE id = ?").get(userId)) as
    | { access: string; sub_status: string | null; sub_plan: string | null; sub_until: string | null; sub_cancel: number; stripe_customer: string | null; trial_until: string | null; trial_kind: string | null }
    | undefined;
  return {
    access: r?.access === "pago" ? "pago" : "libre",
    status: r?.sub_status ?? null,
    plan: r?.sub_plan ?? null,
    until: r?.sub_until ?? null,
    cancel: !!r?.sub_cancel,
    customer: r?.stripe_customer ?? null,
    trialUntil: r?.trial_until ?? null,
    skool: r?.trial_kind === "skool",
  };
}
