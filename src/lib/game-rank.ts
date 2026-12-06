import "server-only";
import { db } from "./db";
import { prizeMult, rankFor, rankName, rankXp, XP } from "./vm-rules";

/**
 * Tu rango (docs/juego-vuelta-al-mundo.md, 9.5): sube toda la vida con lo que aprendes y juegas.
 * Multiplica los premios del juego, así que al principio ganas poquitas monedas y cada vez más.
 * Se calcula al momento (no se guarda): nunca baja.
 */
export function xpOf(userId: string) {
  const r = db
    .prepare(
      `SELECT (SELECT COUNT(*) FROM lesson_progress WHERE user_id = ?) AS lessons,
              (SELECT COUNT(*) FROM vm_attacks WHERE user_id = ? AND status = 'terminado') AS played,
              (SELECT COUNT(*) FROM vm_attacks WHERE user_id = ? AND status = 'terminado' AND won = 1) AS wins,
              (SELECT COUNT(*) FROM user_days WHERE user_id = ?) AS days`,
    )
    .get(userId, userId, userId, userId) as { lessons: number; played: number; wins: number; days: number };
  return r.lessons * XP.lesson + r.wins * XP.win + r.played * XP.played + r.days * XP.day;
}

export const rankOf = (userId: string) => rankFor(xpOf(userId));

/** Todo para enseñar el rango: nombre, multiplicador y cuánto falta para el siguiente. */
export function rankView(userId: string) {
  const xp = xpOf(userId);
  const r = rankFor(xp);
  const from = rankXp(r);
  const to = rankXp(r + 1);
  return { rank: r, xp, from, to, left: to - xp, ...rankName(r), next: rankName(r + 1).label, mult: prizeMult(r) };
}
