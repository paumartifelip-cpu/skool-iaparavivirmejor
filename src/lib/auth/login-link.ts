import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { db } from "@/lib/core/db";

/**
 * Enlace para entrar: Pau se lo manda por WhatsApp a quien ha olvidado la contraseña (o no se aclara con ella)
 * y con un toque está dentro, sin escribir email ni contraseña.
 * - Sirve una sola vez y caduca a las 48 horas. Hacer uno nuevo anula el anterior.
 * - Abrir el enlace no gasta nada (WhatsApp lo abre solo para la vista previa): se gasta al pulsar «Entrar».
 * - En la base de datos solo se guarda su huella (sha256): quien la lea no puede entrar con ella.
 */
const HOURS = 48;
/** Después de entrar con el enlace, durante este rato puede ponerse una contraseña sin saber la anterior. */
export const NEW_PASSWORD_MINUTES = 30;

const hash = (t: string) => createHash("sha256").update(t).digest("hex");

const g = globalThis as { __loginLinks?: Promise<void> };
function table() {
  return (g.__loginLinks ??= db
    .exec(
      `CREATE TABLE IF NOT EXISTS login_links (
         token TEXT PRIMARY KEY,
         user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
         created_at TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS'),
         expires_at TEXT NOT NULL,
         used_at TEXT,
         password_set INTEGER NOT NULL DEFAULT 0
       );
       CREATE INDEX IF NOT EXISTS login_links_user ON login_links (user_id);
       ALTER TABLE login_links ENABLE ROW LEVEL SECURITY;`,
    )
    .catch((e) => {
      g.__loginLinks = undefined;
      throw e;
    }));
}

/** Un enlace nuevo para este alumno (el anterior, si lo había, deja de valer). Devuelve el código, que solo se ve ahora. */
export async function createLoginLink(userId: string): Promise<string> {
  await table();
  const token = randomBytes(24).toString("base64url");
  await db.prepare("DELETE FROM login_links WHERE user_id = ? AND used_at IS NULL").run(userId);
  await db.prepare("INSERT INTO login_links (token, user_id, expires_at) VALUES (?, ?, datetime('now', ?))").run(hash(token), userId, `+${HOURS} hours`);
  return token;
}

const shape = (t: unknown) => typeof t === "string" && /^[A-Za-z0-9_-]{20,64}$/.test(t);

/** ¿De quién es este enlace, si aún vale? (sin gastarlo: para enseñar «Hola, Marta») */
export async function peekLoginLink(token: unknown): Promise<{ name: string } | null> {
  if (!shape(token)) return null;
  await table();
  return ((await db
    .prepare(
      `SELECT u.name FROM login_links l JOIN users u ON u.id = l.user_id
       WHERE l.token = ? AND l.used_at IS NULL AND l.expires_at > datetime('now')`,
    )
    .get(hash(token as string))) as { name: string } | undefined) ?? null;
}

/** Gasta el enlace (una sola vez, aunque se pulse dos veces a la vez). Devuelve el alumno o null si ya no vale. */
export async function spendLoginLink(token: unknown): Promise<string | null> {
  if (!shape(token)) return null;
  await table();
  const r = (await db
    .prepare(
      `UPDATE login_links SET used_at = datetime('now')
       WHERE token = ? AND used_at IS NULL AND expires_at > datetime('now') RETURNING user_id`,
    )
    .get(hash(token as string))) as { user_id: string } | undefined;
  return r?.user_id ?? null;
}

/** ¿Acaba de entrar con un enlace (hace menos de media hora) y aún no se ha puesto contraseña? */
export async function canSetPasswordFromLink(userId: string): Promise<boolean> {
  await table();
  return !!(await db
    .prepare(
      `SELECT 1 FROM login_links WHERE user_id = ? AND used_at IS NOT NULL AND password_set = 0
       AND used_at > datetime('now', ?) LIMIT 1`,
    )
    .get(userId, `-${NEW_PASSWORD_MINUTES} minutes`));
}

/** Ya se ha puesto la contraseña: el permiso de ponerla sin la anterior se acaba. */
export async function markPasswordSet(userId: string) {
  await table();
  await db.prepare("UPDATE login_links SET password_set = 1 WHERE user_id = ? AND used_at IS NOT NULL").run(userId);
}
