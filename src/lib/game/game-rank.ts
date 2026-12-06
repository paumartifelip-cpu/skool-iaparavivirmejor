import "server-only";
import { db } from "@/lib/core/db";
import { prizeMult, rankFor, rankName, rankXp, XP } from "@/lib/game/vm-rules";

/**
 * Tu rango (docs/juego-vuelta-al-mundo.md, 9.5): sube toda la vida con lo que aprendes y juegas.
 * Multiplica los premios del juego, así que al principio ganas poquitas monedas y cada vez más.
 * Se calcula al momento (no se guarda): nunca baja.
 */
export async function xpOf(userId: string) {
  return (await db.prepare(`SELECT ${xpSql("?1")} AS xp`).get(userId) as { xp: number }).xp;
}

/** La XP del rango como expresión SQL, para listas (comunidad, miembros…): `who` es la columna o el parámetro con el id. */
export const xpSql = (who: string) => `(
  (SELECT COUNT(*) FROM lesson_progress WHERE user_id = ${who}) * ${XP.lesson}
  + (SELECT COUNT(*) FROM vm_attacks WHERE user_id = ${who} AND status = 'terminado' AND won = 1) * ${XP.win}
  + (SELECT COUNT(*) FROM vm_attacks WHERE user_id = ${who} AND status = 'terminado') * ${XP.played}
  + (SELECT COUNT(*) FROM user_days WHERE user_id = ${who}) * ${XP.day})`;

export const rankOf = async (userId: string) => rankFor(await xpOf(userId));

/** Todo para enseñar el rango: nombre, multiplicador y cuánto falta para el siguiente. */
export async function rankView(userId: string) {
  const xp = await xpOf(userId);
  const r = rankFor(xp);
  const from = rankXp(r);
  const to = rankXp(r + 1);
  return { rank: r, xp, from, to, left: to - xp, ...rankName(r), next: rankName(r + 1).label, mult: prizeMult(r) };
}
