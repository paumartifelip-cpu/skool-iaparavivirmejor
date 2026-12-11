import "server-only";
import { randomBytes, timingSafeEqual } from "node:crypto";
import { db } from "@/lib/core/db";

/**
 * Enlace de invitación: Pau lo pasa por WhatsApp y quien lo abre se crea la cuenta y entra sin esperar a que le acepten.
 * Es uno solo para todos (como el enlace de un grupo de WhatsApp). Si se filtra, Pau lo cambia y el viejo deja de valer.
 * Vacío = invitaciones apagadas.
 */
const KEY = "invite_code";

export const newInviteCode = () => randomBytes(9).toString("base64url"); // 12 letras al azar

/** El código actual («» si está apagado). La primera vez que Pau lo mira se crea uno. */
export async function inviteCode(createIfMissing = false): Promise<string> {
  const r = (await db.prepare("SELECT value FROM app_meta WHERE key = ?").get(KEY)) as { value: string } | undefined;
  if (r) return r.value;
  if (!createIfMissing) return "";
  const code = newInviteCode();
  await db.prepare("INSERT INTO app_meta (key, value) VALUES (?, ?) ON CONFLICT (key) DO NOTHING").run(KEY, code);
  return ((await db.prepare("SELECT value FROM app_meta WHERE key = ?").get(KEY)) as { value: string }).value;
}

export async function setInviteCode(code: string) {
  await db.prepare("INSERT INTO app_meta (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value").run(KEY, code);
}

/** ¿Este código abre la puerta? (comparación en tiempo constante) */
export async function inviteValid(code: unknown): Promise<boolean> {
  if (typeof code !== "string" || code.length < 8 || code.length > 64) return false;
  const cur = await inviteCode();
  if (!cur || cur.length !== code.length) return false;
  return timingSafeEqual(Buffer.from(cur), Buffer.from(code));
}

/** Los últimos que han entrado con el enlace (para que Pau los vea en Miembros). */
export async function recentInviteJoins(limit = 8) {
  return (await db
    .prepare(
      `SELECT u.id, u.name, a.at FROM audit_log a JOIN users u ON u.id = a.user_id
       WHERE a.action = 'alta-con-enlace' ORDER BY a.at DESC LIMIT ${Math.max(1, Math.min(50, limit))}`,
    )
    .all()) as { id: string; name: string; at: string }[];
}
