import { db } from "@/lib/core/db";
import { DEAL_TO, euros } from "@/lib/ruleta/prizes";

/** El mensaje ya escrito, según el premio del árbol de regalos. */
const TEXT: Record<string, string> = {
  llamada: "¡Hola, Pau! En el árbol de regalos me ha tocado la llamada de 10 minutos contigo. ¿Qué día te va bien? Me llamo: ",
  dias: "¡Hola, Pau! En el árbol de regalos me han tocado los 7 días gratis en la escuela y tengo una duda. Me llamo: ",
  escuela: `¡Hola, Pau! En el árbol de regalos me ha tocado la escuela por ${euros(DEAL_TO)} al mes y tengo una duda. Me llamo: `,
};

/** Abre el WhatsApp de Pau (lo pidió el 25-12-2026). Su número está en la base de datos (app_meta, «regalo_whatsapp»): el repositorio es público. */
export async function GET(req: Request) {
  const text = TEXT[new URL(req.url).searchParams.get("de") ?? ""];
  const row = text ? ((await db.prepare("SELECT value FROM app_meta WHERE key = 'regalo_whatsapp'").get()) as { value: string } | undefined) : undefined;
  if (!text || !/^\d{9,15}$/.test(row?.value ?? "")) return new Response("No encontrado", { status: 404 });
  return new Response(null, { status: 302, headers: { Location: `https://wa.me/${row!.value}?text=${encodeURIComponent(text)}`, "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } });
}
