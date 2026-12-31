import "server-only";
import { db } from "@/lib/core/db";

/**
 * Promoción 3x2 (Pau, 31-12-2026): vienen 3 y pagan 2. Cada uno paga lo suyo con el mismo cupón, pero no entra nadie
 * hasta que han pagado los tres y Pau lo valida en /members/3x2. users.trio_wait = 1 es lo que cierra la puerta
 * (canEnter, auth.ts); la tabla trios guarda quién va con quién. El cupón está en app_meta («cupon_3x2»), nunca en el código.
 */
export const TRIO = 3;
/** Solo cuentan los que siguen pagando (si uno pide que le devuelvan el dinero, vuelve a faltar). Los mismos estados que ACTIVE (membership.ts), que importa este archivo. */
export const PAYING_SQL = "u.sub_status IN ('active', 'trialing', 'past_due')";

export async function trioCoupon(): Promise<{ promo: string; code: string } | null> {
  const r = (await db.prepare("SELECT value FROM app_meta WHERE key = 'cupon_3x2'").get()) as { value: string } | undefined;
  try {
    const v = JSON.parse(r?.value ?? "null") as { promo?: string; code?: string } | null;
    return v?.promo && v.code ? { promo: v.promo, code: v.code } : null;
  } catch {
    return null;
  }
}

/**
 * Lo que ve quien espera: cuántos compañeros faltan por pagar. null: seguro que falta alguno, pero Pau aún no ha dicho
 * quién va con quién. «revisando»: puede que ya estén los tres y falte que Pau lo mire (no se le dice que faltan sin saberlo).
 */
export type TrioLeft = number | null | "revisando";
export async function trioLeft(userId: string): Promise<TrioLeft> {
  const me = (await db.prepare("SELECT grupo FROM trios WHERE user_id = ?").get(userId)) as { grupo: string | null } | undefined;
  if (me?.grupo) {
    const { n } = (await db.prepare(`SELECT COUNT(*) AS n FROM trios t JOIN users u ON u.id = t.user_id WHERE t.grupo = ? AND ${PAYING_SQL}`).get(me.grupo)) as { n: number };
    return Math.max(0, TRIO - n);
  }
  const { n } = (await db.prepare(`SELECT COUNT(*) AS n FROM trios t JOIN users u ON u.id = t.user_id WHERE u.trio_wait = 1 AND ${PAYING_SQL}`).get()) as { n: number };
  return n < TRIO ? null : "revisando";
}

export type TrioRow = { id: string; name: string; email: string; plan: string | null; at: string; grupo: string | null; dentro: boolean; paga: boolean };
export async function trioList(): Promise<TrioRow[]> {
  const rows = (await db
    .prepare(
      `SELECT u.id, u.name, u.email, u.sub_plan AS plan, t.at, t.grupo, u.trio_wait AS espera, CASE WHEN ${PAYING_SQL} THEN 1 ELSE 0 END AS paga
       FROM trios t JOIN users u ON u.id = t.user_id ORDER BY t.at`,
    )
    .all()) as { id: string; name: string; email: string; plan: string | null; at: string; grupo: string | null; espera: number; paga: number }[];
  return rows.map(({ espera, paga, ...r }) => ({ ...r, dentro: !espera, paga: !!paga }));
}

/** Cuántos han pagado y esperan a que Pau los valide. */
export async function trioWaiting(): Promise<number> {
  return ((await db.prepare(`SELECT COUNT(*) AS n FROM users u WHERE u.trio_wait = 1 AND ${PAYING_SQL}`).get()) as { n: number }).n;
}
