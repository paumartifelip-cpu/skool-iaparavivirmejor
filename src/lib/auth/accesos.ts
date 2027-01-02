import "server-only";
import { randomInt, timingSafeEqual } from "node:crypto";
import { nowSql } from "@/lib/auth/auth";
import { db } from "@/lib/core/db";

/**
 * Accesos con nombre (Pau, 1-1-2027): un enlace por persona, con los días que él elija. El nombre solo lo ve Pau.
 * Los días cuentan desde que la persona entra, no desde que se crea el enlace. Apagarlo no echa a quien ya está dentro.
 * El código es de ocho cifras (los enlaces generales tienen seis): hay muchos a la vez y así no se aciertan probando.
 */
export const MAX_DAYS = 365;
export const MAX_PEOPLE = 500;

export type Acceso = { id: string; code: string; name: string; days: number; max_uses: number; expires_at: string | null; off: number; created_at: string; kind: "gratis" | "skool"; ends_at: string | null };
/** Por qué no abre: ya lo ha usado toda la gente que podía, se pasó la fecha o Pau lo apagó. */
export type Cerrado = "usado" | "caducado" | "apagado";

export async function newAccesoCode(): Promise<string> {
  for (;;) {
    const code = String(randomInt(10_000_000, 100_000_000));
    if (!(await db.prepare("SELECT 1 FROM accesos WHERE code = ?").get(code))) return code;
  }
}

export async function accesoByCode(code: string): Promise<Acceso | null> {
  if (!/^\d{8}$/.test(code)) return null;
  const r = (await db.prepare("SELECT * FROM accesos WHERE code = ?").get(code)) as Acceso | undefined;
  return r && timingSafeEqual(Buffer.from(r.code), Buffer.from(code)) ? r : null;
}

/** ¿Sigue abierto? Devuelve por qué no, o null si se puede usar. */
export async function accesoCerrado(a: Acceso): Promise<Cerrado | null> {
  if (a.off) return "apagado";
  if ((a.expires_at && a.expires_at <= nowSql()) || (a.ends_at && a.ends_at <= nowSql())) return "caducado";
  const { n } = (await db.prepare("SELECT COUNT(*) AS n FROM accesos_usos WHERE acceso_id = ?").get(a.id)) as { n: number };
  return Number(n) >= a.max_uses ? "usado" : null;
}

export const accesoUsadoPor = async (id: string, userId: string) => !!(await db.prepare("SELECT 1 FROM accesos_usos WHERE acceso_id = ? AND user_id = ?").get(id, userId));

export type AccesoUso = { id: string | null; name: string | null; at: string; access: string | null; sub: string | null; until: string | null; tipo: string | null };
export type AccesoFila = Acceso & { usos: AccesoUso[] };

/** Todos los accesos, el más nuevo primero, con quién ha entrado con cada uno. */
export async function listAccesos(): Promise<AccesoFila[]> {
  const [rows, usos] = await Promise.all([
    db.prepare("SELECT * FROM accesos ORDER BY created_at DESC, id").all() as Promise<Acceso[]>,
    db
      .prepare("SELECT s.acceso_id, s.at, u.id, u.name, u.access, u.sub_status AS sub, u.trial_until AS until, u.trial_kind AS tipo FROM accesos_usos s LEFT JOIN users u ON u.id = s.user_id ORDER BY s.at")
      .all() as Promise<(AccesoUso & { acceso_id: string })[]>,
  ]);
  return rows.map((r) => ({ ...r, usos: usos.filter((u) => u.acceso_id === r.id) }));
}
