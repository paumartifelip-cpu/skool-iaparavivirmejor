import { db, tx } from "@/lib/core/db";

// Para monitorizar que la web y la base de datos responden (p. ej. con UptimeRobot cada 5 minutos).
// Comprueba que se puede leer y que se puede abrir una escritura (sin escribir nada).
// En Cloudflare, además, deja cargado el código de todas las páginas: el «despertador» (worker.mjs) la visita cada minuto
// y así la primera visita de un alumno a cualquier página no espera a que se cargue.
// No da detalles: solo ok/no ok y el motivo, para que no sirva de pista a nadie.
export async function GET() {
  const problems: string[] = [];
  try {
    await db.prepare("SELECT 1").get();
  } catch {
    problems.push("lectura");
  }
  try {
    await tx(async () => {
      await db.prepare("SELECT 1").get();
    }, "salud");
  } catch {
    problems.push("escritura");
  }
  const preload = (globalThis as { __next_route_preloader?: (stage: string) => Promise<void> }).__next_route_preloader;
  await preload?.("onDemand").catch(() => {});
  const ok = problems.length === 0;
  return Response.json(ok ? { ok } : { ok, problems }, { status: ok ? 200 : 503, headers: { "Cache-Control": "no-store" } });
}
