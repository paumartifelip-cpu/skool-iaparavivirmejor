import { getCurrentUser } from "@/lib/auth/auth";
import { planDaysLeft, planDia } from "@/lib/billing/trial";
import { whatsappLink } from "@/lib/community/whatsapp";
import { db } from "@/lib/core/db";

/**
 * Abre el WhatsApp de Pau con el mensaje ya escrito para renovar (Pau, 2-1-2027). Solo para quien ha entrado con su plan
 * de Skool: el teléfono está en la base de datos (app_meta, «regalo_whatsapp») porque el repositorio es público.
 */
export async function GET() {
  const user = await getCurrentUser();
  const row = user?.trial_kind === "skool" && user.trial_until ? ((await db.prepare("SELECT value FROM app_meta WHERE key = 'regalo_whatsapp'").get()) as { value: string } | undefined) : undefined;
  if (!user?.trial_until || !/^\d{9,15}$/.test(row?.value ?? "")) return new Response("No encontrado", { status: 404 });
  const acaba = planDaysLeft(user.trial_until) < 0 ? "acabó" : "acaba";
  const text = `¡Hola, Pau! Soy ${user.name}. Mi plan ${acaba} el día ${planDia(user.trial_until)}. ¿Cómo puedo hacer para renovarlo?`;
  return new Response(null, { status: 302, headers: { Location: whatsappLink(text, row!.value), "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } });
}
