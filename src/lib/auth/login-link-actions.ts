"use server";

import { redirect } from "next/navigation";
import { createSession, getCurrentUser, requireAdmin, requireUser, revokeOtherSessions } from "@/lib/auth/auth";
import { audit } from "@/lib/auth/audit";
import { canSetPasswordFromLink, createLoginLink, markPasswordSet, spendLoginLink } from "@/lib/auth/login-link";
import { hashPassword, passwordProblem } from "@/lib/auth/password";
import { db } from "@/lib/core/db";
import { guard, UserError } from "@/lib/core/errors";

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
    if (await getCurrentUser()) redirect("/classroom");
    return "Este enlace ya se ha usado o ha caducado. Pídele a Pau uno nuevo.";
  }
  await createSession(userId);
  await audit(userId, "entrar-con-enlace");
  redirect("/acceso/clave");
}

/** Justo después de entrar con el enlace: ponerse una contraseña nueva sin saber la anterior (opcional). */
export async function setPasswordFromLink(_prev: string | null, form: FormData): Promise<string | null> {
  const user = await requireUser();
  if (!(await canSetPasswordFromLink(user.id))) return "Ha pasado demasiado rato. Cámbiala en Mi perfil → Ajustes.";
  const password = String(form.get("password") ?? "");
  const weak = passwordProblem(password, user.email);
  if (weak) return weak;
  await db.prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(hashPassword(password), user.id);
  await markPasswordSet(user.id);
  // Como al cambiarla en Ajustes: los demás dispositivos tendrán que entrar con la nueva
  await revokeOtherSessions(user.id);
  await audit(user.id, "contraseña-con-enlace");
  redirect("/classroom");
}
