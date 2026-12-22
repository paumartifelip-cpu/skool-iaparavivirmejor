"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createSession, getCurrentUser, requireAdmin, revokeOtherSessions } from "@/lib/auth/auth";
import { audit } from "@/lib/auth/audit";
import { canSetPasswordFromLink, createLoginLink, markPasswordSet, spendLoginLink } from "@/lib/auth/login-link";
import { hashPassword, passwordProblem } from "@/lib/auth/password";
import { db } from "@/lib/core/db";
import { guard, UserError } from "@/lib/core/errors";
import { clientIp } from "@/lib/auth/client-ip";
import { defer } from "@/lib/core/defer";
import { canEmail, sendEmail } from "@/lib/core/email";

/** Pau hace un enlace para entrar a un alumno (Miembros → ⋯). Devuelve el código, que solo se ve ahora. */
async function memberLoginLinkImpl(userId: string): Promise<string> {
  const me = await requireAdmin();
  if (typeof userId !== "string") throw new UserError("Datos no válidos.");
  if (userId === me.id) throw new UserError("Para ti no hace falta: ya estás dentro.");
  const target = (await db.prepare("SELECT email, role FROM users WHERE id = ?").get(userId)) as { email: string; role: string } | undefined;
  if (!target) throw new UserError("Ese miembro ya no existe.");
  if (target.role === "admin") throw new UserError("A otro administrador no se le hace enlace desde aquí.");
  const token = await createLoginLink(userId);
  await audit(me.id, "enlace-para-entrar", target.email);
  return token;
}
export async function memberLoginLink(...a: Parameters<typeof memberLoginLinkImpl>) {
  return guard(memberLoginLinkImpl, a);
}

/** El alumno pulsa «Entrar» en la página del enlace: se gasta el enlace y queda dentro. */
export async function enterWithLink(_prev: string | null, form: FormData): Promise<string | null> {
  const userId = await spendLoginLink(String(form.get("token") ?? ""));
  if (!userId) {
    // Dos toques seguidos: el primero ya le ha dejado dentro
    if (await getCurrentUser()) redirect("/inicio");
    return "Este enlace ya se ha usado o ha caducado. Pide otro en la entrada, en «¿Has olvidado tu contraseña?».";
  }
  await createSession(userId);
  await audit(userId, "entrar-con-enlace");
  redirect("/acceso/clave");
}

/** Justo después de entrar con el enlace: ponerse una contraseña nueva sin saber la anterior (opcional). */
export async function setPasswordFromLink(_prev: string | null, form: FormData): Promise<string | null> {
  // Sin requireUser: quien ya no tiene acceso (prueba terminada, baja) también puede ponerse contraseña
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!(await canSetPasswordFromLink(user.id))) return "Ha pasado demasiado rato. Cámbiala en Mi perfil → Ajustes.";
  const password = String(form.get("password") ?? "").trim();
  const weak = passwordProblem(password, user.email);
  if (weak) return weak;
  await db.prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(hashPassword(password), user.id);
  await markPasswordSet(user.id);
  // Como al cambiarla en Ajustes: los demás dispositivos tendrán que entrar con la nueva
  await revokeOtherSessions(user.id);
  await audit(user.id, "contraseña-con-enlace");
  redirect("/inicio");
}

/**
 * «¿Has olvidado tu contraseña?»: el alumno escribe su email y le llega por correo el mismo enlace para entrar
 * que Pau hace desde Miembros (una vez, 48 horas). Después puede ponerse una contraseña nueva.
 * Siempre responde lo mismo, exista o no el email: así nadie puede averiguar quién es alumno.
 */
export async function emailLoginLinkAction(_prev: { ok: boolean; msg: string } | null, form: FormData): Promise<{ ok: boolean; msg: string }> {
  if (!canEmail()) return { ok: false, msg: "Ahora mismo no se pueden mandar correos. Escribe a Pau y te manda el enlace." };
  const email = String(form.get("email") ?? "").trim().toLowerCase().slice(0, 200);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, msg: "Escribe bien tu email, el que usas para entrar." };
  const ip = clientIp(await headers());
  // Límite: 3 enlaces por email y 10 por IP cada 15 minutos (los intentos viejos los borra la entrada normal).
  await db.prepare("DELETE FROM login_attempts WHERE at < datetime('now', '-15 minutes')").run();
  const keys = [`enlace:${email}`, `enlace-ip:${ip}`];
  const ins = db.prepare("INSERT INTO login_attempts (key) VALUES (?)");
  for (const k of keys) await ins.run(k);
  const count = async (k: string) => ((await db.prepare("SELECT COUNT(*) AS n FROM login_attempts WHERE key = ?").get(k)) as { n: number }).n;
  if ((await count(keys[0])) > 3 || (await count(keys[1])) > 10) return { ok: false, msg: "Ya te hemos mandado varios. Mira tu correo (también en spam) o espera 15 minutos." };

  const done = { ok: true, msg: `Si ${email} es de un alumno, te acabamos de mandar un enlace para entrar. Mira tu correo (y la carpeta de spam). Dura 48 horas.` };
  const user = (await db.prepare("SELECT id, name, role FROM users WHERE email = ?").get(email)) as { id: string; name: string; role: string } | undefined;
  // Al administrador no: su cuenta es la más valiosa y él no la pierde.
  if (!user || user.role === "admin") return done;
  // Se manda en segundo plano: la respuesta tarda lo mismo exista o no el email.
  defer(async () => {
    const token = await createLoginLink(user.id);
    await sendEmail({
      to: email,
      service: true,
      subject: "Tu enlace para entrar en la escuela",
      title: `Hola, ${user.name.split(" ")[0]}`,
      body: "Pulsa el botón y entrarás en la escuela sin contraseña. Justo después podrás ponerte una nueva. El enlace sirve una sola vez y dura 48 horas.",
      ctaLabel: "Entrar en la escuela",
      ctaPath: `/acceso/${token}`,
    });
    await audit(user.id, "enlace-por-email");
  });
  return done;
}
