import fs from "node:fs";
import { db, STORAGE_DIR } from "@/lib/db";

// Para monitorizar que la web y la base de datos responden (p. ej. con UptimeRobot cada 5 minutos).
// Comprueba que se puede leer, que se puede escribir (sin escribir nada) y que queda disco libre.
// No da detalles: solo ok/no ok y el motivo, para que no sirva de pista a nadie.
export async function GET() {
  const problems: string[] = [];
  try {
    db.prepare("SELECT 1").get();
  } catch {
    problems.push("lectura");
  }
  try {
    db.exec("BEGIN IMMEDIATE");
    db.exec("ROLLBACK");
  } catch {
    problems.push("escritura");
  }
  try {
    const s = fs.statfsSync(STORAGE_DIR);
    if (s.bavail * s.bsize < 1024 ** 3) problems.push("disco casi lleno");
  } catch {
    /* sin datos de disco: no es motivo para marcar caída */
  }
  const ok = problems.length === 0;
  return Response.json(ok ? { ok } : { ok, problems }, { status: ok ? 200 : 503, headers: { "Cache-Control": "no-store" } });
}
