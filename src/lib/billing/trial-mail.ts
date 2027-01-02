import "server-only";
import { db } from "@/lib/core/db";
import { PLAN_AVISO, planDia } from "@/lib/billing/trial";
import { notifyUserByEmail } from "@/lib/core/email";

/**
 * Avisos por correo de la prueba gratis: «te quedan 2 días» y «tu prueba ha terminado» (una vez cada uno).
 * No hay reloj en el servidor: se mira como mucho una vez cada hora, aprovechando la visita de cualquier alumno.
 */
export async function checkTrialMails() {
  const claimed = await db
    .prepare("INSERT INTO app_meta (key, value) VALUES ('trial_mail_at', datetime('now')) ON CONFLICT (key) DO UPDATE SET value = excluded.value WHERE app_meta.value < datetime('now', '-3600 seconds')")
    .run();
  if (!claimed.changes) return;
  const NOT_PAID = "access = 'pago' AND (sub_status IS NULL OR sub_status NOT IN ('active', 'trialing', 'past_due'))";
  const soon = (await db
    .prepare(`SELECT id FROM users WHERE ${NOT_PAID} AND trial_kind IS NULL AND trial_mail < 1 AND trial_until > datetime('now') AND trial_until <= datetime('now', '+2 days')`)
    .all()) as { id: string }[];
  for (const u of soon) {
    if (!(await db.prepare("UPDATE users SET trial_mail = 1 WHERE id = ? AND trial_mail < 1").run(u.id)).changes) continue;
    await notifyUserByEmail(u.id, {
      subject: "Te quedan 2 días gratis en IA para Vivir Mejor",
      title: "Te quedan 2 días gratis",
      body: "Tu prueba gratis de la escuela acaba en 2 días. Si quieres seguir con los cursos, la clase de los lunes y la comunidad, hazte miembro: todo lo que has hecho se guarda.",
      ctaLabel: "Hacerme miembro",
      ctaPath: "/suscripcion",
    }, true);
  }
  const ended = (await db
    .prepare(`SELECT id FROM users WHERE ${NOT_PAID} AND trial_kind IS NULL AND trial_mail < 2 AND trial_until <= datetime('now') AND trial_until > datetime('now', '-7 days')`)
    .all()) as { id: string }[];
  for (const u of ended) {
    if (!(await db.prepare("UPDATE users SET trial_mail = 2 WHERE id = ? AND trial_mail < 2").run(u.id)).changes) continue;
    await notifyUserByEmail(u.id, {
      subject: "Tu prueba gratis ha terminado",
      title: "Tu prueba gratis ha terminado",
      body: "Gracias por probar la escuela. Para seguir entrando, elige un plan: tus lecciones, tus monedas y tu colección te esperan tal como las dejaste.",
      ctaLabel: "Hacerme miembro",
      ctaPath: "/suscripcion",
    }, true);
  }
  // Los que vienen de Skool con su plan pagado: 15 días antes y el día que acaba. En la página está el botón para escribir a Pau.
  const planes = (await db
    .prepare(
      `SELECT id, trial_until, CASE WHEN trial_until <= datetime('now') THEN 2 ELSE 1 END AS paso FROM users WHERE ${NOT_PAID} AND trial_kind = 'skool'
       AND ((trial_mail < 1 AND trial_until > datetime('now') AND trial_until <= datetime('now', '+${PLAN_AVISO} days')) OR (trial_mail < 2 AND trial_until <= datetime('now') AND trial_until > datetime('now', '-7 days')))`,
    )
    .all()) as { id: string; trial_until: string; paso: number }[];
  for (const u of planes) {
    const paso = Number(u.paso);
    if (!(await db.prepare("UPDATE users SET trial_mail = ? WHERE id = ? AND trial_mail < ?").run(paso, u.id, paso)).changes) continue;
    const dia = planDia(u.trial_until);
    await notifyUserByEmail(u.id, {
      subject: paso === 1 ? `Tu plan acaba el ${dia}` : "Tu plan ha acabado",
      title: paso === 1 ? `Tu plan acaba el ${dia}` : "Tu plan ha acabado",
      body: paso === 1
        ? "Es el plan que pagaste en Skool. Si quieres seguir, toca el botón y escribe a Pau por WhatsApp: te dirá cómo renovarlo. Aquí no se te cobra nada solo."
        : `Acabó el ${dia}. Todo lo que has hecho está guardado. Para volver a entrar, toca el botón y escribe a Pau por WhatsApp: te dirá cómo renovarlo.`,
      ctaLabel: "Renovar mi plan",
      ctaPath: "/suscripcion",
    }, true);
  }
}
