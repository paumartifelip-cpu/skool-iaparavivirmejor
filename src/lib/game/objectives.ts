import "server-only";
import { randomBytes } from "node:crypto";
import { db, tx } from "@/lib/core/db";
import { UserError } from "@/lib/core/errors";
import { claimedGoals, GOALS, stepOf, type GoalId, type Reward } from "@/lib/game/game-path";
import { givePack } from "@/lib/game/vm";

/**
 * Primeros pasos: comprobar cada objetivo y entregar su premio (docs/juego-vuelta-al-mundo.md, 9.0).
 * Van en orden: solo se puede reclamar el siguiente. Al reclamarlo se abre la parte del juego que trae.
 */

const n = async (sql: string, ...args: string[]) => (await db.prepare(sql).get(...args) as { n: number }).n;

/** ¿Hay algún país de otro equipo que se pueda retar? Si no, el paso del reto no puede bloquear. */
function enemyCountries(userId: string) {
  return n("SELECT COUNT(*) AS n FROM vm_countries c WHERE c.defense IS NOT NULL AND c.team <> COALESCE((SELECT team FROM vm_members WHERE user_id = ?), '')", userId);
}
/** Retar a otro equipo; si ningún otro equipo tiene países, cuenta ganar 3 partidas en países libres. */
async function retoProgress(userId: string): Promise<[number, number]> {
  const retos = await n("SELECT COUNT(*) AS n FROM vm_attacks WHERE user_id = ? AND kind = 'reto'", userId);
  if (retos > 0 || (await enemyCountries(userId)) > 0) return [retos, 1];
  return [await n("SELECT COUNT(*) AS n FROM vm_attacks WHERE user_id = ? AND status = 'terminado' AND won = 1 AND kind <> 'guiado'", userId), 3];
}

/** Cuánto llevas de cada objetivo (have/need). */
async function progress(userId: string): Promise<Record<GoalId, [number, number]>> {
  return {
    primera: [await n("SELECT COUNT(*) AS n FROM lesson_progress WHERE user_id = ?", userId), 1],
    pais: [await n("SELECT COUNT(*) AS n FROM vm_attacks WHERE user_id = ? AND status = 'terminado' AND won = 1", userId), 1],
    sobre: [await n("SELECT COUNT(*) AS n FROM vm_packs WHERE user_id = ? AND opened_at IS NOT NULL", userId), 1],
    lecciones: [await n("SELECT COUNT(*) AS n FROM lesson_progress WHERE user_id = ?", userId), 3],
    reto: await retoProgress(userId),
    puzle: [await n("SELECT COUNT(*) AS n FROM sbc_claims WHERE user_id = ?", userId), 1],
    curso: [
      await n("SELECT COUNT(*) AS n FROM user_cards u JOIN cards k ON k.id = u.card_id WHERE u.user_id = ? AND k.course_id IS NOT NULL AND u.earned_at IS NOT NULL", userId),
      1,
    ],
    partidas: [await n("SELECT COUNT(*) AS n FROM vm_attacks WHERE user_id = ? AND status IN ('terminado', 'esperando')", userId), 10],
    nivel: [await n("SELECT COUNT(*) AS n FROM user_cards WHERE user_id = ? AND level > 1", userId), 1],
  };
}

export type GoalView = (typeof GOALS)[number] & {
  n: number;
  have: number;
  needN: number;
  state: "hecho" | "reclamar" | "ahora" | "luego";
  opensName: string;
  opensEmoji: string;
  rewardText: string;
};

export const rewardText = (r: Reward) =>
  [r.card ? "un personaje" : "", r.packs ? (r.packs === 1 ? "1 sobre" : `${r.packs} sobres`) : "", r.coins ? `${r.coins} monedas` : ""].filter(Boolean).join(" + ");

/** Los Primeros pasos de un alumno: hechos, el que toca (o listo para reclamar) y los que vienen. */
export async function goalsOf(userId: string): Promise<GoalView[]> {
  const claimed = await claimedGoals(userId);
  const p = await progress(userId);
  let current = false;
  return GOALS.map((g, i) => {
    const [have, needN] = p[g.id];
    let state: GoalView["state"];
    if (claimed.has(g.id)) state = "hecho";
    else if (!current) {
      current = true;
      state = have >= needN ? "reclamar" : "ahora";
    } else state = "luego";
    const s = g.opens ? stepOf(g.opens) : null;
    // Ningún otro equipo tiene países: el paso del reto se cambia por ganar 3 partidas (nunca se queda bloqueado)
    const alt = g.id === "reto" && needN === 3 ? { goal: "Gana 3 partidas", how: "Ahora ningún otro equipo tiene países que retar: mientras tanto, cuenta ganar 3 partidas en países libres." } : {};
    return { ...g, ...alt, n: i + 1, have: Math.min(have, needN), needN, state, opensName: s?.name ?? "", opensEmoji: s?.emoji ?? "", rewardText: rewardText(g.reward) };
  });
}

/** El objetivo que toca ahora (o null si ya los ha hecho todos). */
export const nextGoal = async (userId: string) => (await goalsOf(userId)).find((g) => g.state === "reclamar" || g.state === "ahora") ?? null;

/** Un personaje común al azar que aún no tienes (el premio del primer objetivo). */
async function giftCard(userId: string) {
  const c = await db
      .prepare(
        `SELECT k.id, k.name FROM cards k LEFT JOIN courses c ON c.id = k.course_id
       WHERE k.active = 1 AND k.rarity = 'comun' AND (k.course_id IS NULL OR c.published = 1)
         AND k.id NOT IN (SELECT card_id FROM user_cards WHERE user_id = ?)
       ORDER BY RANDOM() LIMIT 1`,
      )
      .get(userId) as { id: string; name: string } | undefined;
  if (!c) return null;
  await db.prepare("INSERT INTO user_cards (id, user_id, card_id) VALUES (?, ?, ?)").run(randomBytes(8).toString("hex"), userId, c.id);
  return c.name;
}

/** Reclama el premio del objetivo que toca. Devuelve qué te ha dado y qué se ha abierto. */
export function claimGoal(userId: string, goalId: unknown) {
  return tx(async () => {
    const g = (await goalsOf(userId)).find((x) => x.id === goalId);
    if (!g) throw new UserError("Ese objetivo no existe.");
    if (g.state === "hecho") throw new UserError("Ya tienes este premio.");
    if (g.state !== "reclamar") throw new UserError(g.state === "luego" ? "Primero el objetivo anterior." : `Aún te falta: ${g.goal.toLowerCase()}.`);
    await db.prepare("INSERT INTO objective_claims (user_id, goal) VALUES (?, ?)").run(userId, g.id);
    const card = g.reward.card ? await giftCard(userId) : null;
    for (let i = 1; i <= (g.reward.packs ?? 0); i++) await givePack(userId, "objetivo", `${g.id}:${i}`);
    if (g.reward.coins)
      await db.prepare("INSERT INTO coin_ledger (user_id, amount, kind, ref, note) VALUES (?, ?, 'objetivo', ?, ?) ON CONFLICT DO NOTHING").run(userId, g.reward.coins, g.id, `Objetivo: ${g.goal}`);
    if (g.opens) await db.prepare("INSERT INTO path_open (user_id, step) VALUES (?, ?) ON CONFLICT DO NOTHING").run(userId, g.opens);
    return { reward: card ? g.rewardText.replace("un personaje", card) : g.rewardText, opens: g.opensName, emoji: g.opensEmoji, href: g.opens ? stepOf(g.opens).href : "/juego" };
  });
}
