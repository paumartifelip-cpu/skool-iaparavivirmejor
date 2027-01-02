import "server-only";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { createHash, randomBytes } from "node:crypto";
import { cache } from "react";
import { clientIp } from "@/lib/auth/client-ip";
import { db } from "@/lib/core/db";
import { defer } from "@/lib/core/defer";
import { UserError } from "@/lib/core/errors";
import { noteAction } from "@/lib/core/progress-check";

// En producción, el prefijo __Host- obliga a HTTPS y a que la cookie sea solo de este dominio exacto:
// nadie puede plantar una cookie de sesión desde otro subdominio.
export const SESSION_COOKIE = process.env.NODE_ENV === "production" ? "__Host-session" : "session";
const SESSION_DAYS = 30;
const MAX_SESSIONS = 10;
/** Si entras y a tu sesión le quedan menos días que esto, se alarga otros 30: quien entra a menudo no tiene que volver a poner la contraseña. */
const RENEW_BELOW_DAYS = 25;

export type User = {
  id: string;
  email: string;
  name: string;
  role: "admin" | "member";
  avatar: string | null;
  bio: string | null;
  /** Marco del avatar (tienda del juego). Viene con la sesión para no preguntarlo otra vez en la cabecera. */
  frame?: string | null;
  /** Membresía: «libre» (entra siempre) o «pago» (entra mientras su suscripción de Stripe esté activa). */
  access?: string | null;
  sub_status?: string | null;
  /** Prueba gratis: hasta esta fecha (texto UTC «AAAA-MM-DD HH:MM:SS») entra sin pagar aunque sea «pago». */
  trial_until?: string | null;
  /** «skool»: lo que tiene hasta trial_until ya lo pagó en Skool (no es una prueba gratis). */
  trial_kind?: string | null;
  /** Promoción 3x2: 1 = ha pagado, pero no entra hasta que paguen sus dos compañeros y Pau los valide. */
  trio_wait?: number | null;
  /** Modo Aventura/Master: viene con la sesión para no preguntarlo en cada página. */
  view_mode?: string | null;
  /** Recorrido por la escuela: 0 sin empezar … 99 hecho */
  tour_step?: number | null;
};

/** Con estos estados de Stripe se entra («past_due»: el cobro ha fallado y Stripe lo reintenta, aún no se corta). */
const ACTIVE_SUB = new Set(["active", "trialing", "past_due"]);
export const hasActiveSub = (u: Pick<User, "sub_status">) => !!u.sub_status && ACTIVE_SUB.has(u.sub_status);
/** Ahora en el formato de las fechas de la base de datos (texto UTC «AAAA-MM-DD HH:MM:SS»). */
export const nowSql = () => new Date().toISOString().slice(0, 19).replace("T", " ");
/** ¿Está en su prueba gratis? (cuenta «pago» sin suscripción y con la fecha de fin aún por llegar) */
export const inTrial = (u: Pick<User, "access" | "sub_status" | "trial_until" | "trio_wait">) =>
  u.access === "pago" && (!hasActiveSub(u) || !!u.trio_wait) && !!u.trial_until && u.trial_until > nowSql();
export const canEnter = (u: Pick<User, "role" | "access" | "sub_status" | "trial_until" | "trio_wait">) =>
  u.role === "admin" || u.access !== "pago" || (hasActiveSub(u) && !u.trio_wait) || inTrial(u);
/** Ha pagado con el 3x2 y espera a sus compañeros */
export const waitsTrio = (u: Pick<User, "role" | "access" | "sub_status" | "trial_until" | "trio_wait">) => !canEnter(u) && hasActiveSub(u) && !!u.trio_wait;

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

/** «Chrome en Mac», «Safari en iPhone»… a partir del navegador. */
export function deviceName(ua: string): string {
  const os = /iPhone/.test(ua) ? "iPhone" : /iPad/.test(ua) ? "iPad" : /Android/.test(ua) ? (/Mobile/.test(ua) ? "Android" : "tablet Android")
    : /Macintosh|Mac OS X/.test(ua) ? "Mac" : /Windows/.test(ua) ? "Windows" : /CrOS/.test(ua) ? "Chromebook" : /Linux/.test(ua) ? "Linux" : "";
  const br = /Edg\//.test(ua) ? "Edge" : /OPR\/|Opera/.test(ua) ? "Opera" : /SamsungBrowser/.test(ua) ? "Samsung Internet"
    : /Firefox|FxiOS/.test(ua) ? "Firefox" : /Chrome|CriOS/.test(ua) ? "Chrome" : /Safari/.test(ua) ? "Safari" : "";
  if (br && os) return `${br} en ${os}`;
  return br || os || "Navegador desconocido";
}

export async function createSession(userId: string) {
  const token = randomBytes(32).toString("hex");
  const expires = new Date(Date.now() + SESSION_DAYS * 864e5);
  const now = new Date().toISOString();
  const h = await headers();
  await db.prepare("DELETE FROM sessions WHERE expires_at < ?").run(now);
  await db.prepare("INSERT INTO sessions (token, user_id, expires_at, created_at, last_used_at, device, ip) VALUES (?, ?, ?, ?, ?, ?, ?)").run(
        hashToken(token),
        userId,
        expires.toISOString(),
        now,
        now,
        deviceName(h.get("user-agent") ?? "").slice(0, 60),
        clientIp(h).slice(0, 64)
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
  // Quien sale a propósito no vuelve a la última página: el siguiente que entre empieza en Inicio
  jar.delete(RETURN_COOKIE);
}

/** Última página que ha visto el alumno (la apunta ProfileSaver), para volver a ella al entrar tras caducar la sesión. */
export const RETURN_COOKIE = "volver";
const RETURN_OK = /^\/(classroom|community|calendar|members|perfil|search|album|map|juego|logros|yo|settings)(?:[/?#]|$)/;

/** Adónde ir tras entrar: la última página si es de la escuela; si no, Inicio. La cookie se gasta. */
export async function pathAfterLogin(): Promise<string> {
  const jar = await cookies();
  let path = "";
  try {
    path = decodeURIComponent(jar.get(RETURN_COOKIE)?.value ?? "");
  } catch {}
  if (jar.get(RETURN_COOKIE)) jar.delete(RETURN_COOKIE);
  return path.length < 300 && RETURN_OK.test(path) && !/[\\\s]|\/\//.test(path) ? path : "/inicio";
}

export async function userFromToken(token: string | undefined): Promise<User | null> {
  if (!token) return null;
  const hashed = hashToken(token);
  const row = await db
      .prepare(
        `SELECT u.id, u.email, u.name, u.role, u.avatar, u.bio, u.frame, u.access, u.sub_status, u.trial_until, u.trial_kind, u.trio_wait, u.view_mode, u.tour_step, s.expires_at, s.last_used_at
       FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ?`
      )
      .get(hashed) as (User & { expires_at: string; last_used_at: string | null }) | undefined;
  if (!row || new Date(row.expires_at) < new Date()) return null;
  const { expires_at: _e, last_used_at: used, ...user } = row;
  void _e;
  // «Último uso» con precisión de una hora y en segundo plano: nunca frena la carga de la página.
  if (!used || Date.now() - Date.parse(used) > 36e5)
    defer(() => db.prepare("UPDATE sessions SET last_used_at = ? WHERE token = ?").run(new Date().toISOString(), hashed));
  return user;
}

/** Alarga la sesión de este dispositivo si le quedan menos de 25 días (la llama el navegador como mucho una vez al día). */
export async function renewSession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return;
  const row = await db.prepare("SELECT expires_at FROM sessions WHERE token = ?").get(hashToken(token)) as { expires_at: string } | undefined;
  if (!row) return;
  const left = Date.parse(row.expires_at) - Date.now();
  if (left <= 0 || left > RENEW_BELOW_DAYS * 864e5) return;
  const expires = new Date(Date.now() + SESSION_DAYS * 864e5);
  await db.prepare("UPDATE sessions SET expires_at = ? WHERE token = ?").run(expires.toISOString(), hashToken(token));
  jar.set(SESSION_COOKIE, token, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", expires, path: "/" });
}

export type DeviceSession = { id: string; device: string; created_at: string | null; last_used_at: string | null; current: boolean };

/** Los dispositivos donde este usuario tiene la sesión abierta, el actual primero y luego por último uso. */
export async function listSessions(userId: string): Promise<DeviceSession[]> {
  const mine = (await cookies()).get(SESSION_COOKIE)?.value;
  const current = mine ? hashToken(mine) : "";
  const rows = (await db
    .prepare("SELECT token, device, created_at, last_used_at FROM sessions WHERE user_id = ? AND expires_at > ?")
    .all(userId, new Date().toISOString())) as { token: string; device: string | null; created_at: string | null; last_used_at: string | null }[];
  return rows
    .map((r) => ({
      // Al navegador solo le llega un trozo del identificador (que ya es un resumen del secreto, no la cookie).
      id: r.token.slice(0, 16),
      device: r.device || "Dispositivo de antes",
      created_at: r.created_at,
      last_used_at: r.last_used_at,
      current: r.token === current,
    }))
    .sort((a, b) => Number(b.current) - Number(a.current) || (b.last_used_at ?? "").localeCompare(a.last_used_at ?? ""));
}

/** Cierra la sesión de uno de sus dispositivos (no el actual: para eso está «Cerrar sesión»). */
export async function closeSession(userId: string, id: string) {
  const mine = (await cookies()).get(SESSION_COOKIE)?.value;
  const current = mine ? hashToken(mine) : "";
  if (typeof id !== "string" || !/^[0-9a-f]{16}$/.test(id)) throw new UserError("Ese dispositivo no existe.");
  const r = await db
    .prepare("DELETE FROM sessions WHERE user_id = ? AND substr(token, 1, 16) = ? AND token != ?")
    .run(userId, id, current);
  return r.changes > 0;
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
  // Quien entra pagando y ha dejado de pagar va a «Mi suscripción» (desde ahí renueva en un clic)
  if (!canEnter(user)) redirect("/suscripcion");
  await noteAction(user.id);
  return user;
}

export async function requireAdmin(): Promise<User> {
  const user = await requireUser();
  if (user.role !== "admin") throw new UserError("Solo los administradores pueden hacer esto.");
  return user;
}
