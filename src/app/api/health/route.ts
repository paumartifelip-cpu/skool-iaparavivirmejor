import { db } from "@/lib/db";

// Para monitorizar que la web y la base de datos responden (p. ej. con UptimeRobot).
export async function GET() {
  try {
    db.prepare("SELECT 1").get();
    return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ ok: false }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
