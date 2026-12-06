import "server-only";
import { headers } from "next/headers";
import { db, newId } from "./db";

/**
 * Registro de actividad sensible (inicios de sesión, contraseñas y acciones de administrador).
 * Si algún día pasa algo raro, aquí se ve quién hizo qué, cuándo y desde qué IP. Se guardan 180 días.
 */
export async function audit(userId: string | null, action: string, detail = "") {
  let ip = "";
  try {
    const h = await headers();
    const list = (h.get("x-forwarded-for") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
    ip = list[list.length - 1] ?? h.get("x-real-ip") ?? "";
  } catch {
    /* fuera de una petición */
  }
  try {
    await db.prepare("INSERT INTO audit_log (id, user_id, action, detail, ip) VALUES (?, ?, ?, ?, ?)").run(
            newId(), userId, action.slice(0, 60), detail.slice(0, 300), ip.slice(0, 64)
          );
    if (Math.random() < 0.01) await db.prepare("DELETE FROM audit_log WHERE at < datetime('now', '-180 days')").run();
  } catch {
    /* el registro nunca debe romper la acción */
  }
}

export type AuditEntry = { at: string; action: string; detail: string; ip: string; user_name: string | null };

export async function recentAudit(limit = 60): Promise<AuditEntry[]> {
  return await db
      .prepare(
        `SELECT a.at, a.action, a.detail, a.ip, u.name AS user_name
       FROM audit_log a LEFT JOIN users u ON u.id = a.user_id ORDER BY a.at DESC, a.id DESC LIMIT ?`
      )
      .all(limit) as AuditEntry[];
}
