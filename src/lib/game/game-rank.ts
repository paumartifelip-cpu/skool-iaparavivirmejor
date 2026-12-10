import "server-only";
import { db } from "@/lib/core/db";
import { distinctLessonsSql } from "@/lib/courses/copies";
import { ACTIVE_WEEK_DAYS, LEVEL_MAX, prizeMult, rankFor, rankName, rankXp, XP } from "@/lib/game/vm-rules";

/**
 * Tu nivel del pasaporte (docs/juego-vuelta-al-mundo.md, 9.5): del 01 al 100, sube con lo que aprendes y juegas.
 * Multiplica los premios del juego, así que al principio ganas poquitas monedas y cada vez más.
 * Se calcula al momento. Una lección copiada en dos cursos cuenta una sola vez.
 */
export async function xpOf(userId: string) {
  return (await db.prepare(`SELECT ${xpSql("?1")} AS xp`).get(userId) as { xp: number }).xp;
}

/** La XP del rango como expresión SQL, para listas (comunidad, miembros…): `who` es la columna o el parámetro con el id. */
export const xpSql = (who: string) => `GREATEST(0,
  ${distinctLessonsSql(who)} * ${XP.lesson}
  + (SELECT COUNT(*) FROM vm_attacks WHERE user_id = ${who} AND status = 'terminado' AND won = 1) * ${XP.win}
  + (SELECT COUNT(*) FROM vm_attacks WHERE user_id = ${who} AND status = 'terminado') * ${XP.played}
  + (SELECT COUNT(*) FROM user_days WHERE user_id = ${who}) * ${XP.day}
  + (SELECT COUNT(*) FROM likes WHERE author_id = ${who}) * ${XP.given}
  + (SELECT COUNT(*) FROM post_shares WHERE user_id = ${who}) * ${XP.share}
  + (SELECT COUNT(*) FROM (SELECT 1 FROM lesson_progress WHERE user_id = ${who}
       GROUP BY date_trunc('week', completed_at::timestamp) HAVING COUNT(DISTINCT substr(completed_at, 1, 10)) >= ${ACTIVE_WEEK_DAYS}) w) * ${XP.week})`;

export const rankOf = async (userId: string) => rankFor(await xpOf(userId));

/** Todo para enseñar el rango: nombre, multiplicador y cuánto falta para el siguiente. */
export async function rankView(userId: string) {
  const xp = await xpOf(userId);
  const r = rankFor(xp);
  const from = rankXp(r);
  const top = r + 1 >= LEVEL_MAX;
  const to = top ? from : rankXp(r + 1);
  return { rank: r, level: r + 1, top, xp, from, to, left: Math.max(0, to - xp), pct: top ? 100 : ((xp - from) / (to - from)) * 100, ...rankName(r), next: top ? null : rankName(r + 1).label, mult: prizeMult(r) };
}
