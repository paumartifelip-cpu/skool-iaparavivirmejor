import { contar, evento, puerta } from "@/lib/eventos/datos";

/** La puerta: a la hora lleva a la videollamada; antes o después, a la página, que dice cuánto falta. */
export async function GET() {
  const [to, e] = [await puerta(), await evento()];
  if (to && e) await contar(e.id, "entrar");
  return new Response(null, { status: 302, headers: { Location: to ?? "/", "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } });
}
