import "server-only";
import { db } from "@/lib/core/db";

/**
 * Solicitudes para entrar en la escuela: quien todavía no es alumno deja su nombre, su email y la contraseña
 * que quiere usar, y el administrador le da acceso desde Miembros. La tabla se crea sola la primera vez.
 */
const g = globalThis as { __joinTable?: Promise<void> };
export function joinTable() {
  return (g.__joinTable ??= db
    .exec(
      `CREATE TABLE IF NOT EXISTS join_requests (
         email TEXT PRIMARY KEY,
         name TEXT NOT NULL,
         message TEXT NOT NULL DEFAULT '',
         ip TEXT NOT NULL DEFAULT '',
         created_at TEXT NOT NULL
       );
       ALTER TABLE join_requests ADD COLUMN IF NOT EXISTS password_hash TEXT;
       ALTER TABLE join_requests ENABLE ROW LEVEL SECURITY;`
    )
    .catch((e) => {
      g.__joinTable = undefined;
      throw e;
    }));
}

export type JoinRequest = { email: string; name: string; message: string; created_at: string };

export async function listJoinRequests(): Promise<JoinRequest[]> {
  await joinTable();
  return (await db
    .prepare("SELECT email, name, message, created_at FROM join_requests ORDER BY created_at DESC LIMIT 100")
    .all()) as JoinRequest[];
}
