import { contar, evento, puerta } from "@/lib/eventos/datos";

/** La puerta: lleva a la videollamada; si aún no está puesta o la clase ha terminado, a la página. */
export async function GET() {
  const [to, e] = [await puerta(), await evento()];
  if (to && e) await contar(e.id, "entrar");
  return new Response(null, { status: 302, headers: { Location: to ?? "/", "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } });
}
