import "server-only";
import { db } from "@/lib/core/db";
import { distinctLessonsSql, LESSON_KEY } from "@/lib/courses/copies";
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

/**
 * La misma XP, pero de todos a la vez: una tabla (user_id, xp) para la lista de miembros.
 * Con xpSql la base hace 8 cuentas por cada miembro; así hace unas pocas en total, haya los miembros que haya (las lecciones se comparan por número, no por texto).
 * Si cambias una fórmula, cambia también la otra.
 */
export const XP_ALL_SQL = `(SELECT user_id, GREATEST(0, SUM(n)) AS xp FROM (
  SELECT user_id, COUNT(*) * ${XP.lesson} AS n FROM (SELECT DISTINCT p.user_id, k.k FROM lesson_progress p
    JOIN (SELECT l.id, dense_rank() OVER (ORDER BY ${LESSON_KEY("l")}) AS k FROM lessons l) k ON k.id = p.lesson_id) d GROUP BY user_id
  UNION ALL SELECT user_id, COUNT(*) FILTER (WHERE won = 1) * ${XP.win} + COUNT(*) * ${XP.played} FROM vm_attacks WHERE status = 'terminado' GROUP BY user_id
  UNION ALL SELECT user_id, COUNT(*) * ${XP.day} FROM user_days GROUP BY user_id
  UNION ALL SELECT author_id, COUNT(*) * ${XP.given} FROM likes GROUP BY author_id
  UNION ALL SELECT user_id, COUNT(*) * ${XP.share} FROM post_shares GROUP BY user_id
  UNION ALL SELECT user_id, COUNT(*) * ${XP.week} FROM (SELECT user_id FROM (SELECT DISTINCT user_id, substr(completed_at, 1, 10) AS day FROM lesson_progress) d
    GROUP BY user_id, date_trunc('week', day::timestamp) HAVING COUNT(*) >= ${ACTIVE_WEEK_DAYS}) w GROUP BY user_id
) t GROUP BY user_id)`;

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
