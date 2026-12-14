import { db } from "@/lib/core/db";
import { completeCheckout, refreshSubscription } from "@/lib/billing/membership";
import { verifyWebhook } from "@/lib/billing/stripe";

/**
 * Avisos de Stripe: pago hecho, renovación, cobro fallido, cambio de plan, cancelación…
 * Solo se fía de avisos con la firma correcta, y en cada uno vuelve a leer el estado real en Stripe.
 * Si algo falla contesta 500 y Stripe lo reintenta solo (durante días).
 */
export async function POST(req: Request) {
  const payload = await req.text();
  if (!(await verifyWebhook(payload, req.headers.get("stripe-signature")))) return new Response("firma incorrecta", { status: 400 });

  let event: { id: string; type: string; data: { object: Record<string, unknown> } };
  try {
    event = JSON.parse(payload);
  } catch {
    return new Response("json", { status: 400 });
  }
  if (await db.prepare("SELECT 1 FROM stripe_events WHERE id = ?").get(event.id)) return Response.json({ ok: true, repetido: true });

  const o = event.data.object;
  try {
    switch (event.type) {
      case "checkout.session.completed":
      case "checkout.session.async_payment_succeeded":
        if (o.mode === "subscription") await completeCheckout(String(o.id));
        break;
      case "customer.subscription.created":
      case "customer.subscription.updated":
      case "customer.subscription.deleted":
      case "customer.subscription.paused":
      case "customer.subscription.resumed":
        await refreshSubscription(String(o.id));
        break;
      case "invoice.paid":
      case "invoice.payment_failed": {
        const sub =
          (o.subscription as string | undefined) ??
          ((o.parent as { subscription_details?: { subscription?: string } } | undefined)?.subscription_details?.subscription);
        if (sub) await refreshSubscription(sub);
        break;
      }
    }
  } catch (e) {
    console.error("[stripe] webhook", event.type, (e as Error).message);
    return new Response("error", { status: 500 });
  }
  await db.prepare("INSERT INTO stripe_events (id, type) VALUES (?, ?) ON CONFLICT DO NOTHING").run(event.id, event.type);
  return Response.json({ ok: true });
}
