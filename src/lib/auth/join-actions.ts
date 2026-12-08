"use server";

import { randomBytes } from "node:crypto";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { getCurrentUser, requireAdmin } from "@/lib/auth/auth";
import { audit } from "@/lib/auth/audit";
import { clientIp } from "@/lib/auth/client-ip";
import { joinTable } from "@/lib/auth/join";
import { hashPassword, passwordProblem } from "@/lib/auth/password";
import { db, newId } from "@/lib/core/db";
import { guard, UserError } from "@/lib/core/errors";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Quien todavía no es alumno pide entrar. Devuelve null si ha ido bien, o el motivo si no. */
export async function requestJoin(_prev: string | null, form: FormData): Promise<string | null> {
  if (await getCurrentUser()) return null;
  // Campo trampa invisible: las personas lo dejan vacío, los robots lo rellenan.
  if (String(form.get("web") ?? "")) return null;
  const name = String(form.get("name") ?? "").trim().slice(0, 80);
  const email = String(form.get("email") ?? "").trim().toLowerCase().slice(0, 200);
  const message = String(form.get("message") ?? "").trim().slice(0, 500);
  const password = String(form.get("password") ?? "");
  if (!name) return "Escribe tu nombre.";
  if (!EMAIL.test(email)) return "Ese email no parece correcto. Revísalo.";
  const weak = passwordProblem(password, email);
  if (weak) return weak;

  // Como mucho 5 solicitudes por conexión cada hora (frena el spam).
  const ip = clientIp(await headers());
  const key = `join:${ip}`;
  await db.prepare("INSERT INTO rate_hits (key) VALUES (?)").run(key);
  const { n } = (await db.prepare("SELECT COUNT(*) AS n FROM rate_hits WHERE key = ? AND at >= datetime('now', '-3600 seconds')").get(key)) as { n: number };
  if (n > 5) return "Has enviado varias solicitudes seguidas. Espera un rato y vuelve a probar.";

  await joinTable();
  // Si ya es alumno no se apunta nada (y no se dice, para no revelar quién es miembro): la pantalla le recuerda que puede entrar.
  if (await db.prepare("SELECT 1 FROM users WHERE email = ?").get(email)) return null;
  await db
    .prepare(
      `INSERT INTO join_requests (email, name, message, ip, created_at, password_hash) VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT (email) DO UPDATE SET name = excluded.name, message = excluded.message, ip = excluded.ip,
         created_at = excluded.created_at, password_hash = excluded.password_hash`
    )
    .run(email, name, message, ip.slice(0, 64), new Date().toISOString(), hashPassword(password));
  revalidatePath("/members");
  return null;
}

/**
 * El administrador acepta una solicitud: se crea la cuenta con la contraseña que eligió el alumno al pedir plaza,
 * así que no hay que enviarle ninguna. Solo las solicitudes antiguas (sin contraseña) reciben una temporal.
 */
async function acceptJoinImpl(email: string): Promise<{ email: string; pass: string | null }> {
  const me = await requireAdmin();
  await joinTable();
  const r = (await db.prepare("SELECT name, email, password_hash FROM join_requests WHERE email = ?").get(String(email))) as
    | { name: string; email: string; password_hash: string | null }
    | undefined;
  if (!r) throw new UserError("Esa solicitud ya no está. Recarga la página.");
  if (await db.prepare("SELECT 1 FROM users WHERE email = ?").get(r.email)) {
    await db.prepare("DELETE FROM join_requests WHERE email = ?").run(r.email);
    throw new UserError("Ya hay un alumno con ese email. He quitado la solicitud.");
  }
  const pass = r.password_hash ? null : randomBytes(9).toString("base64url"); // 12 caracteres al azar
  await db
    .prepare("INSERT INTO users (id, email, name, password_hash, role) VALUES (?, ?, ?, ?, 'member')")
    .run(newId(), r.email, r.name, r.password_hash ?? hashPassword(pass!));
  await db.prepare("DELETE FROM join_requests WHERE email = ?").run(r.email);
  await audit(me.id, "añadir-miembro", r.email);
  revalidatePath("/members");
  return { email: r.email, pass };
}

async function dismissJoinImpl(email: string) {
  await requireAdmin();
  await joinTable();
  await db.prepare("DELETE FROM join_requests WHERE email = ?").run(String(email));
  revalidatePath("/members");
}

export async function acceptJoin(...args: Parameters<typeof acceptJoinImpl>) {
  return guard(acceptJoinImpl, args);
}
export async function dismissJoin(...args: Parameters<typeof dismissJoinImpl>) {
  return guard(dismissJoinImpl, args);
}
