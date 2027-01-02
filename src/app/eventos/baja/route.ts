import { baja } from "@/lib/eventos/avisos";

const page = (body: string) =>
  new Response(`<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Avisos de la clase</title><style>body{margin:0;min-height:100dvh;display:grid;place-items:center;background:#f2f2f6;color:#14161f;font:20px/1.4 system-ui,sans-serif}main{max-width:440px;margin:16px;padding:28px;border-radius:28px;background:#fff;text-align:center}h1{margin:0 0 12px;font-size:32px;line-height:1.1}button,a{display:block;box-sizing:border-box;width:100%;margin-top:20px;padding:15px;border:0;border-radius:99px;background:#ff6a1a;color:#14161f;font:800 20px system-ui,sans-serif;text-decoration:none;cursor:pointer}</style></head><body><main>${body}</main></body></html>`, {
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
  });

/** Solo pregunta: algunos correos abren solos todos los enlaces, y eso no puede dar de baja a nadie. */
export function GET() {
  return page('<h1>¿Dejar de recibir avisos?</h1><p>Sigues apuntado a la clase, pero ya no te escribiremos.</p><form method="post"><button>No quiero más avisos</button></form>');
}

/** El botón de la página, y el «cancelar suscripción» de Gmail y Apple (List-Unsubscribe). */
export async function POST(req: Request) {
  await baja(new URL(req.url).searchParams.get("p") ?? "");
  return page('<h1>Hecho</h1><p>No te escribiremos más sobre esta clase.</p><a href="/">Ver la clase</a>');
}
