"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createSession, getCurrentUser, requireAdmin } from "@/lib/auth/auth";
import { audit } from "@/lib/auth/audit";
import { clientIp } from "@/lib/auth/client-ip";
import { inviteValid, newInviteCode, setInviteCode } from "@/lib/auth/invite";
import { joinTable } from "@/lib/auth/join";
import { hashPassword, passwordProblem } from "@/lib/auth/password";
import { db, newId } from "@/lib/core/db";
import { guard } from "@/lib/core/errors";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** Como mucho tantas cuentas nuevas por conexión cada hora: si el enlace acaba en manos de un robot no puede crear cientos, pero en una charla con 15 personas en el mismo wifi entran todas. */
const PER_IP_HOUR = 20;

/** Alta con el enlace de invitación: se crea la cuenta y entra al momento. Devuelve el error para la pantalla, si lo hay. */
export async function joinWithInvite(_prev: string | null, form: FormData): Promise<string | null> {
  if (await getCurrentUser()) redirect("/classroom");
  const code = String(form.get("code") ?? "");
  if (!(await inviteValid(code))) return "Este enlace ya no vale. Pídele a Pau el nuevo.";
  // Campo trampa invisible: las personas lo dejan vacío, los robots lo rellenan.
  if (String(form.get("web") ?? "")) return "No se ha podido crear la cuenta.";
  const name = String(form.get("name") ?? "").trim().slice(0, 80);
  const email = String(form.get("email") ?? "").trim().toLowerCase().slice(0, 200);
  const password = String(form.get("password") ?? "");
  if (!name) return "Escribe tu nombre.";
  if (!EMAIL.test(email)) return "Ese email no parece correcto. Revísalo.";
  const weak = passwordProblem(password, email);
  if (weak) return weak;

  const ip = clientIp(await headers());
  const key = `invite:${ip}`;
  await db.prepare("INSERT INTO rate_hits (key) VALUES (?)").run(key);
  const { n } = (await db.prepare("SELECT COUNT(*) AS n FROM rate_hits WHERE key = ? AND at >= datetime('now', '-3600 seconds')").get(key)) as { n: number };
  if (n > PER_IP_HOUR) return "Se han creado varias cuentas seguidas desde aquí. Espera un rato y vuelve a probar.";

  if (await db.prepare("SELECT 1 FROM users WHERE email = ?").get(email))
    return "Ya tienes una cuenta con ese email. Entra con tu contraseña (si no la recuerdas, escríbele a Pau).";
  const id = newId();
  try {
    await db.prepare("INSERT INTO users (id, email, name, password_hash, role) VALUES (?, ?, ?, ?, 'member')").run(id, email, name, hashPassword(password));
  } catch (e) {
    // Dos clics a la vez en «Crear mi cuenta»: la segunda choca con la primera, que ya ha creado la cuenta.
    if ((e as { code?: string }).code === "23505") return "Ya tienes una cuenta con ese email. Entra con tu contraseña.";
    throw e;
  }
  // Si antes había pedido plaza, esa solicitud ya no hace falta.
  await joinTable();
  await db.prepare("DELETE FROM join_requests WHERE email = ?").run(email);
  await audit(id, "alta-con-enlace", email);
  await createSession(id);
  revalidatePath("/members");
  redirect("/classroom");
}

/** Pau cambia el enlace (el viejo deja de valer) o lo apaga. Devuelve el código nuevo («» si lo ha apagado). */
async function changeInviteImpl(on: boolean): Promise<string> {
  const me = await requireAdmin();
  const code = on ? newInviteCode() : "";
  await setInviteCode(code);
  await audit(me.id, on ? "enlace-invitacion-nuevo" : "enlace-invitacion-apagado");
  revalidatePath("/members");
  return code;
}
export async function changeInvite(...a: Parameters<typeof changeInviteImpl>) {
  return guard(changeInviteImpl, a);
}
