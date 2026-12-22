import "server-only";
import { db } from "@/lib/core/db";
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
    .prepare(`SELECT id FROM users WHERE ${NOT_PAID} AND trial_mail < 1 AND trial_until > datetime('now') AND trial_until <= datetime('now', '+2 days')`)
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
    .prepare(`SELECT id FROM users WHERE ${NOT_PAID} AND trial_mail < 2 AND trial_until <= datetime('now') AND trial_until > datetime('now', '-7 days')`)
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
}
