"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createSession, getCurrentUser, requireAdmin } from "@/lib/auth/auth";
import { audit } from "@/lib/auth/audit";
import { clientIp } from "@/lib/auth/client-ip";
import { freshCode, INVITE_KINDS, inviteCode, inviteValid, setInviteCode, TRIAL_DAYS, type InviteKind } from "@/lib/auth/invite";
import { hashPassword, passwordProblem } from "@/lib/auth/password";
import { db, newId } from "@/lib/core/db";
import { guard, UserError } from "@/lib/core/errors";
import { stillCharged } from "@/lib/billing/membership";
import { canEmail, sendInviteEmail, sendWelcomeEmail } from "@/lib/core/email";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** Como mucho tantas cuentas nuevas por conexión cada hora: si el enlace acaba en manos de un robot no puede crear cientos, pero en una charla con 15 personas en el mismo wifi entran todas. */
const PER_IP_HOUR = 20;

/** Alta con el enlace de invitación: se crea la cuenta y entra al momento. Devuelve el error para la pantalla, si lo hay. */
export async function joinWithInvite(_prev: string | null, form: FormData): Promise<string | null> {
  if (await getCurrentUser()) redirect("/inicio");
  const code = String(form.get("code") ?? "");
  const kind = await inviteValid(code);
  if (!kind) return "Este enlace ya no vale. Pídele a Pau el nuevo.";
  const days = TRIAL_DAYS[kind];
  // Campo trampa invisible: las personas lo dejan vacío, los robots lo rellenan.
  if (String(form.get("web") ?? "")) return "No se ha podido crear la cuenta.";
  const name = String(form.get("name") ?? "").trim().slice(0, 80);
  const email = String(form.get("email") ?? "").trim().toLowerCase().slice(0, 200);
  const password = String(form.get("password") ?? "").trim();
  if (!name) return "Escribe tu nombre.";
  if (!EMAIL.test(email)) return "Ese email no parece correcto. Revísalo.";
  const weak = passwordProblem(password, email);
  if (weak) return weak;

  const ip = clientIp(await headers());
  const key = `invite:${ip}`;
  await db.prepare("INSERT INTO rate_hits (key) VALUES (?)").run(key);
  const { n } = (await db.prepare("SELECT COUNT(*) AS n FROM rate_hits WHERE key = ? AND at >= datetime('now', '-3600 seconds')").get(key)) as { n: number };
  if (n > PER_IP_HOUR) return "Se han creado varias cuentas seguidas desde aquí. Espera un rato y vuelve a probar.";

  const had = (await db.prepare("SELECT access FROM users WHERE email = ?").get(email)) as { access: string } | undefined;
  if (had)
    return kind === "libre" && had.access === "pago"
      ? "Ya tienes una cuenta con ese email. Entra con tu contraseña y después vuelve a tocar este mismo enlace: tu cuenta pasará a ser gratis."
      : "Ya tienes una cuenta con ese email. Entra con tu contraseña (si no la recuerdas, toca «¿Has olvidado tu contraseña?»).";
  const id = newId();
  try {
    if (days)
      // Prueba gratis: cuenta de pago que entra sin pagar hasta trial_until; luego la escuela le lleva a pagar (canEnter)
      await db
        .prepare("INSERT INTO users (id, email, name, password_hash, role, access, trial_until) VALUES (?, ?, ?, ?, 'member', 'pago', datetime('now', ?))")
        .run(id, email, name, hashPassword(password), `+${days} days`);
    else await db.prepare("INSERT INTO users (id, email, name, password_hash, role) VALUES (?, ?, ?, ?, 'member')").run(id, email, name, hashPassword(password));
  } catch (e) {
    // Dos clics a la vez en «Crear mi cuenta»: la segunda choca con la primera, que ya ha creado la cuenta.
    if ((e as { code?: string }).code === "23505") return "Ya tienes una cuenta con ese email. Entra con tu contraseña.";
    throw e;
  }
  await audit(id, "alta-con-enlace", days ? `${email} (prueba ${days} días)` : email);
  await createSession(id);
  // Correo de bienvenida (Pau, 17-12-2026). Si falla no pasa nada: la cuenta ya está creada.
  await sendWelcomeEmail(email, name, days).catch(() => false);
  revalidatePath("/members");
  redirect("/inicio");
}

/**
 * Quien ya tenía cuenta de prueba (o se dio de baja) y recibe después el enlace gratis para siempre: su cuenta pasa a ser
 * de acceso libre. Antes el enlace no le decía nada y la escuela le pedía pagar.
 */
export async function claimFreeInvite(_prev: string | null, form: FormData): Promise<string | null> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if ((await inviteValid(String(form.get("code") ?? ""))) !== "libre") return "Este enlace ya no vale. Pídele a Pau el nuevo.";
  if (await stillCharged(user.id)) return "Ahora mismo pagas una suscripción. Cancélala primero en «Mi suscripción» y vuelve a tocar este enlace.";
  await db.prepare("UPDATE users SET access = 'libre' WHERE id = ? AND access = 'pago'").run(user.id);
  await audit(user.id, "acceso-libre-con-enlace");
  revalidatePath("/members");
  redirect("/inicio");
}

/** Pau cambia el enlace (el viejo deja de valer) o lo apaga. Devuelve el código nuevo («» si lo ha apagado). */
async function changeInviteImpl(on: boolean, kind: InviteKind = "libre"): Promise<string> {
  const me = await requireAdmin();
  if (!INVITE_KINDS.includes(kind)) throw new Error("Enlace no válido");
  const code = on ? await freshCode() : "";
  await setInviteCode(code, kind);
  await audit(me.id, on ? "enlace-invitacion-nuevo" : "enlace-invitacion-apagado", kind);
  revalidatePath("/members");
  return code;
}
export async function changeInvite(...a: Parameters<typeof changeInviteImpl>) {
  return guard(changeInviteImpl, a);
}

/** Pau manda la invitación por correo (Pau, 17-12-2026): el mismo enlace que por WhatsApp, con el aspecto del correo de bienvenida. */
async function emailInviteImpl(to: string, kind: InviteKind = "libre"): Promise<string> {
  const me = await requireAdmin();
  if (!INVITE_KINDS.includes(kind)) throw new Error("Enlace no válido");
  const email = to.trim().toLowerCase().replace(/\s+/g, "");
  if (!EMAIL.test(email) || email.length > 200) throw new UserError("Revisa el email: le falta algo (por ejemplo, la @ o el «.com»).");
  if (!canEmail()) throw new UserError("El correo no está configurado: no se puede enviar.");
  const code = await inviteCode(false, kind);
  if (!code) throw new UserError("Este enlace está apagado: créalo primero.");
  const ok = await sendInviteEmail(email, code, kind === "libre" ? 0 : TRIAL_DAYS[kind]);
  if (!ok) throw new UserError("No se ha podido enviar. Prueba otra vez en un momento.");
  await audit(me.id, "invitacion-por-correo", kind);
  return email;
}
export async function emailInvite(...a: Parameters<typeof emailInviteImpl>) {
  return guard(emailInviteImpl, a);
}
