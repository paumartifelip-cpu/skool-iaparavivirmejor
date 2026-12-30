import { db } from "@/lib/core/db";
import { DEAL_TO, OWN_TO, usd } from "@/lib/ruleta/prizes";

/** Lo que ha tocado, tal como sale en el mensaje ya escrito. */
const WON: Record<string, string> = {
  llamada: "ha tocado la llamada de 10 minutos contigo",
  dias: "han tocado los 7 días gratis en la escuela",
  escuela: `ha tocado la escuela por ${usd(DEAL_TO)} al mes`,
  oferta: `ha tocado el Gordo: la escuela por ${usd(OWN_TO)} al mes`,
  beta: "ha tocado ser beta tester de la nueva escuela",
};

/** Abre el WhatsApp de Pau (lo pidió el 25-12-2026) para validar un premio gordo; n: su número. El teléfono está en la base de datos (app_meta, «regalo_whatsapp»): el repositorio es público. */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const won = Object.hasOwn(WON, q.get("de") ?? "") ? WON[q.get("de")!] : "";
  const n = /^\d{6}$/.test(q.get("n") ?? "") ? ` Mi número de premio es ${q.get("n")}.` : "";
  const row = won ? ((await db.prepare("SELECT value FROM app_meta WHERE key = 'regalo_whatsapp'").get()) as { value: string } | undefined) : undefined;
  if (!/^\d{9,15}$/.test(row?.value ?? "")) return new Response("No encontrado", { status: 404 });
  const text = `¡Hola, Pau! En el árbol de regalos me ${won}.${n} Te mando la foto para validarlo. Me llamo: `;
  return new Response(null, { status: 302, headers: { Location: `https://wa.me/${row!.value}?text=${encodeURIComponent(text)}`, "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } });
}
