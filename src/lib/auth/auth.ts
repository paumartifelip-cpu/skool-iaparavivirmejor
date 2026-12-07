import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createHash, randomBytes } from "node:crypto";
import { cache } from "react";
import { db } from "@/lib/core/db";
import { UserError } from "@/lib/core/errors";
import { noteAction } from "@/lib/core/progress-check";

// En producción, el prefijo __Host- obliga a HTTPS y a que la cookie sea solo de este dominio exacto:
// nadie puede plantar una cookie de sesión desde otro subdominio.
export const SESSION_COOKIE = process.env.NODE_ENV === "production" ? "__Host-session" : "session";
const SESSION_DAYS = 30;
const MAX_SESSIONS = 10;

export type User = {
  id: string;
  email: string;
  name: string;
  role: "admin" | "member";
  avatar: string | null;
  bio: string | null;
  /** Marco del avatar (tienda del juego). Viene con la sesión para no preguntarlo otra vez en la cabecera. */
  frame?: string | null;
};

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export async function createSession(userId: string) {
  const token = randomBytes(32).toString("hex");
  const expires = new Date(Date.now() + SESSION_DAYS * 864e5);
  await db.prepare("DELETE FROM sessions WHERE expires_at < ?").run(new Date().toISOString());
  await db.prepare("INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)").run(
        hashToken(token),
        userId,
        expires.toISOString()
      );
  // Como mucho 10 dispositivos con la sesión abierta: si entra en uno más, se cierra el más antiguo.
  await db.prepare(
        `DELETE FROM sessions WHERE user_id = ? AND token NOT IN
       (SELECT token FROM sessions WHERE user_id = ? ORDER BY expires_at DESC LIMIT ${MAX_SESSIONS})`
      ).run(userId, userId);
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    expires,
    path: "/",
  });
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await db.prepare("DELETE FROM sessions WHERE token = ?").run(hashToken(token));
  jar.delete(SESSION_COOKIE);
}

export async function userFromToken(token: string | undefined): Promise<User | null> {
  if (!token) return null;
  const row = await db
      .prepare(
        `SELECT u.id, u.email, u.name, u.role, u.avatar, u.bio, u.frame, s.expires_at
       FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ?`
      )
      .get(hashToken(token)) as (User & { expires_at: string }) | undefined;
  if (!row || new Date(row.expires_at) < new Date()) return null;
  const { expires_at: _e, ...user } = row;
  void _e;
  return user;
}

/** Cierra todas las demás sesiones del usuario (p. ej. al cambiar la contraseña). */
export async function revokeOtherSessions(userId: string) {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  await db.prepare("DELETE FROM sessions WHERE user_id = ? AND token != ?").run(userId, token ? hashToken(token) : "");
}

export const getCurrentUser = cache(async (): Promise<User | null> => {
  return userFromToken((await cookies()).get(SESSION_COOKIE)?.value);
});

export async function requireUser(): Promise<User> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  await noteAction(user.id);
  return user;
}

export async function requireAdmin(): Promise<User> {
  const user = await requireUser();
  if (user.role !== "admin") throw new UserError("Solo los administradores pueden hacer esto.");
  return user;
}
