import type { NextRequest } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { db } from "@/lib/core/db";
import { CAN_ENTER_SQL, sendEmail } from "@/lib/core/email";
import { schoolDay } from "@/lib/core/today";
import { nextMondayClass } from "@/lib/courses/monday-class";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function authorized(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) return false;
  const auth = req.headers.get("authorization") ?? "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  if (token.length !== secret.length) return false;
  return timingSafeEqual(Buffer.from(token), Buffer.from(secret));
}

/**
 * Aviso automático 15 minutos antes del Lunes de Skool en directo.
 * Llamar cada lunes a las 18:45 (hora España) con cabecera `Authorization: Bearer <CRON_SECRET>`
 * (desde UptimeRobot, cron-job.org o un Cron Trigger de Cloudflare).
 */
export async function GET(req: NextRequest) {
  if (!process.env.CRON_SECRET?.trim()) {
    return Response.json({ ok: false, error: "Falta CRON_SECRET" }, { status: 503 });
  }
  if (!authorized(req)) {
    return Response.json({ ok: false, error: "No autorizado" }, { status: 401 });
  }
  if (!process.env.RESEND_API_KEY?.trim()) {
    return Response.json({ ok: false, error: "Falta RESEND_API_KEY" }, { status: 503 });
  }

  const force = req.nextUrl.searchParams.get("force") === "1";
  const next = nextMondayClass();
  const minLeft = Math.round((next.getTime() - Date.now()) / 60_000);
  if (!force && (minLeft < 0 || minLeft > 25)) {
    return Response.json({ ok: true, skipped: "not-yet", minLeft });
  }

  const today = schoolDay();
  const prev = (await db.prepare("SELECT value FROM app_meta WHERE key = 'monday_email_sent'").get()) as { value: string } | undefined;
  if (!force && prev?.value === today) {
    return Response.json({ ok: true, skipped: "already-sent", today });
  }

  // Se apunta ANTES de mandar: si la llamada se corta o se repite a la vez, nadie lo recibe dos veces
  const mine = await db
    .prepare("INSERT INTO app_meta (key, value) VALUES ('monday_email_sent', ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value WHERE app_meta.value <> excluded.value")
    .run(today);
  if (!force && !mine.changes) return Response.json({ ok: true, skipped: "already-sent", today });

  const users = (await db.prepare(`SELECT email FROM users WHERE email_alerts = 1 AND ${CAN_ENTER_SQL}`).all()) as { email: string }[];
  let sent = 0;
  for (const u of users) {
    const mail = {
      to: u.email,
      subject: "🔴 En 15 min empieza el Lunes de Skool en directo",
      title: "En 15 minutos empezamos el Lunes de Skool",
      body: "A las 19:00 (hora España) nos vemos en directo con Pau. Entra al calendario para acceder a la sala.",
      ctaLabel: "Ir a la clase en directo",
      ctaPath: "/calendar",
    };
    // Resend frena si van muy seguidos (2 por segundo): un respiro entre correos y un reintento
    if ((await sendEmail(mail)) || (await sleep(1100), await sendEmail(mail))) sent++;
    await sleep(550);
  }

  return Response.json({ ok: true, sent, total: users.length });
}
