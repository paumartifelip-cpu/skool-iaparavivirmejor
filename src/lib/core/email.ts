import "server-only";
import { db } from "@/lib/core/db";
import { ENV_URL, OFFICIAL_URL } from "@/lib/core/site-url";

const SITE_URL = ENV_URL || OFFICIAL_URL;

function esc(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/** Lo mismo que canEnter (auth.ts), para las consultas: quién puede entrar hoy en la escuela. */
export const CAN_ENTER_SQL =
  "(role = 'admin' OR COALESCE(access, '') <> 'pago' OR (COALESCE(sub_status, '') IN ('active', 'trialing', 'past_due') AND trio_wait = 0) OR COALESCE(trial_until, '') > datetime('now'))";

export type EmailMessage = {
  to: string;
  subject: string;
  title: string;
  body: string;
  ctaLabel: string;
  ctaPath: string;
  /** Correo de servicio (p. ej. el enlace para entrar): sin el pie de «desactivar avisos». */
  service?: boolean;
  /** Si viene, se manda este HTML (y este texto) en vez de la plantilla de aviso. */
  html?: string;
  text?: string;
};

/**
 * Envía un aviso por email usando Resend (gratis hasta 3.000/mes, compatible con Cloudflare Workers).
 * Si falta RESEND_API_KEY no hace nada y devuelve false sin romper ninguna acción.
 */
/** ¿Se pueden mandar correos? (hay clave de Resend) */
export const canEmail = () => !!process.env.RESEND_API_KEY?.trim();

export async function sendEmail(msg: EmailMessage): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey || !msg.to || msg.to.endsWith("@local")) return false;
  const from = process.env.RESEND_FROM?.trim() || "IA para Vivir Mejor <onboarding@resend.dev>";
  const href = msg.ctaPath.startsWith("http") ? msg.ctaPath : `${SITE_URL}${msg.ctaPath.startsWith("/") ? "" : "/"}${msg.ctaPath}`;
  const html = msg.html ?? `<!doctype html><html lang="es"><body style="margin:0;padding:24px;background:#f5f5f7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#1d1d1f">
  <div style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:20px;padding:28px 28px 24px;border:1px solid rgba(0,0,0,.06)">
    <p style="margin:0 0 8px;font-size:12px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:#6e6e73">IA para Vivir Mejor</p>
    <h1 style="margin:0 0 12px;font-size:22px;line-height:1.25;letter-spacing:-.02em">${esc(msg.title)}</h1>
    <p style="margin:0 0 22px;font-size:15px;line-height:1.55;color:#424245">${esc(msg.body)}</p>
    <a href="${esc(href)}" style="display:inline-block;background:#1d1d1f;color:#ffffff;text-decoration:none;font-weight:600;font-size:15px;padding:11px 22px;border-radius:999px">${esc(msg.ctaLabel)}</a>
    <p style="margin:24px 0 0;padding-top:16px;border-top:1px solid rgba(0,0,0,.06);font-size:12px;color:#86868b">
      ${msg.service ? "Si no lo has pedido tú, no hagas nada: sin pulsar el botón nadie puede entrar." : `Puedes desactivar estos avisos en cualquier momento desde <a href="${esc(SITE_URL + "/perfil")}" style="color:#6e6e73">Mi perfil</a>.`}
    </p>
  </div></body></html>`;
  const text = msg.text ?? `${msg.title}\n\n${msg.body}\n\n${msg.ctaLabel}: ${href}\n\n${msg.service ? "Si no lo has pedido tú, no hagas nada." : `Desactivar avisos: ${SITE_URL}/perfil`}`;

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ from, to: [msg.to], subject: msg.subject, html, text }),
      signal: AbortSignal.timeout(6000),
    });
    return res.ok;
  } catch {
    return false;
  }
}

/** Envía un aviso por email a un miembro si tiene los avisos activados (`email_alerts = 1`). */
export async function notifyUserByEmail(
  userId: string,
  msg: Omit<EmailMessage, "to">,
  /** Solo los de su prueba gratis: los demás no se mandan a quien ya no puede entrar en la escuela. */
  evenWithoutAccess = false,
): Promise<boolean> {
  if (!process.env.RESEND_API_KEY?.trim()) return false;
  const row = (await db
    .prepare(`SELECT email, email_alerts, ${CAN_ENTER_SQL} AS enters FROM users WHERE id = ?`)
    .get(userId)) as { email: string; email_alerts: number; enters: boolean } | undefined;
  if (!row || !row.email_alerts || (!row.enters && !evenWithoutAccess)) return false;
  return sendEmail({ ...msg, to: row.email });
}

/** El correo de bienvenida al crear la cuenta (invitación o pago). No para por nada si falla. */
export async function sendWelcomeEmail(to: string, name: string, trialDays = 0, planUntil: string | null = null): Promise<boolean> {
  const { welcomeEmail } = await import("@/lib/core/welcome-email");
  return sendEmail({ to, ...welcomeEmail(name, to, SITE_URL, trialDays, planUntil) });
}

/** La invitación por correo que manda Pau desde «Enlaces de invitación» (con el mismo enlace que por WhatsApp). */
export async function sendInviteEmail(to: string, code: string, trialDays = 0): Promise<boolean> {
  const { inviteEmail } = await import("@/lib/core/invite-email");
  return sendEmail({ to, ...inviteEmail(`${SITE_URL}/invitacion/${code}`, SITE_URL, trialDays) });
}
