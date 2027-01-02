import { avisar } from "@/lib/eventos/avisos";

/**
 * Lo llama el despertador de Cloudflare cada minuto (worker.mjs). No lleva contraseña a propósito: no recibe nada, no cuenta
 * nada y solo manda el aviso que toca a esa hora, una vez a cada persona. Llamarlo de más no cambia nada.
 */
export async function POST() {
  try {
    await avisar();
  } catch (err) {
    console.error("avisos de eventos", err);
    return new Response(null, { status: 500 });
  }
  return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
}
