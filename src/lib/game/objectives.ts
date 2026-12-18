import "server-only";
import { randomBytes } from "node:crypto";
import { db, tx } from "@/lib/core/db";
import { UserError } from "@/lib/core/errors";
import { claimedGoals, GOALS, pathOf, stepOf, type GoalId, type Reward } from "@/lib/game/game-path";
import { givePack } from "@/lib/game/vm";

/**
 * Primeros pasos: comprobar cada objetivo y entregar su premio (docs/juego-vuelta-al-mundo.md, 9.0).
 * Van en orden: solo se puede reclamar el siguiente. Al reclamarlo se abre la parte del juego que trae.
 */

/** Cuánto llevas de cada objetivo (have/need). Todo en una sola consulta: antes eran diez, una detrás de otra. */
async function progress(userId: string): Promise<Record<GoalId, [number, number]>> {
  const r = (await db
    .prepare(
      `SELECT
         (SELECT COUNT(*) FROM lesson_progress WHERE user_id = ?1) AS lessons,
         (SELECT COUNT(*) FROM vm_attacks WHERE user_id = ?1 AND status = 'terminado' AND won = 1) AS won,
         (SELECT COUNT(*) FROM vm_attacks WHERE user_id = ?1 AND status = 'terminado' AND won = 1 AND kind <> 'guiado') AS "wonFree",
         (SELECT COUNT(*) FROM vm_attacks WHERE user_id = ?1 AND kind = 'reto') AS retos,
         (SELECT COUNT(*) FROM vm_attacks WHERE user_id = ?1 AND status IN ('terminado', 'esperando')) AS played,
         (SELECT COUNT(*) FROM vm_packs WHERE user_id = ?1 AND opened_at IS NOT NULL) AS packs,
         (SELECT COUNT(*) FROM user_cards u JOIN cards k ON k.id = u.card_id
            WHERE u.user_id = ?1 AND k.course_id IS NOT NULL AND u.earned_at IS NOT NULL) AS courses,
         -- Personajes del juego de Oro
         (SELECT COUNT(*) FROM user_cards u JOIN cards k ON k.id = u.card_id
            WHERE u.user_id = ?1 AND k.course_id IS NULL AND k.rarity = 'oro') AS gold,
         -- ¿Hay algún país de otro equipo que se pueda retar? Si no, el paso del reto no puede bloquear.
         (SELECT COUNT(*) FROM vm_countries c WHERE c.defense IS NOT NULL
            AND c.team <> COALESCE((SELECT team FROM vm_members WHERE user_id = ?1), '')) AS enemies`,
    )
    .get(userId)) as Record<"lessons" | "won" | "wonFree" | "retos" | "played" | "packs" | "courses" | "gold" | "enemies", number>;
  return {
    primera: [r.lessons, 1],
    pais: [r.won, 1],
    sobre: [r.packs, 1],
    lecciones: [r.lessons, 3],
    // Retar a otro equipo; si ningún otro equipo tiene países, cuenta ganar 3 partidas en países libres.
    reto: r.retos > 0 || r.enemies > 0 ? [r.retos, 1] : [r.wonFree, 3],
    curso: [r.courses, 1],
    partidas: [r.played, 10],
    nivel: [r.gold, 1],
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
  /** Ya lo podrías hacer, pero lo que necesita aún no se ha abierto («Mañana se abre la tienda»). */
  wait: string | null;
};

export const rewardText = (r: Reward) =>
  [r.card ? "un personaje" : "", r.packs ? (r.packs === 1 ? "1 sobre" : `${r.packs} sobres`) : "", r.coins ? `${r.coins} monedas` : ""].filter(Boolean).join(" + ");

/** Los Primeros pasos de un alumno: hechos, el que toca (o listo para reclamar) y los que vienen. */
export async function goalsOf(userId: string): Promise<GoalView[]> {
  const [claimed, p, path] = await Promise.all([claimedGoals(userId), progress(userId), pathOf({ id: userId, role: "alumno" })]);
  const steps = new Map(path.map((s) => [s.id, s]));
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
    const need = g.needs && state === "ahora" ? steps.get(g.needs) : null;
    const wait = need && need.state !== "open" ? need.wait : null;
    return { ...g, ...alt, n: i + 1, have: Math.min(have, needN), needN, state, opensName: s?.name ?? "", opensEmoji: s?.emoji ?? "", rewardText: rewardText(g.reward), wait };
  });
}

/** El objetivo que toca ahora (o null si ya los ha hecho todos). */
export const nextGoal = async (userId: string) => (await goalsOf(userId)).find((g) => g.state === "reclamar" || g.state === "ahora") ?? null;

/** Un personaje Normal del juego al azar que aún no tienes (el premio del primer objetivo). */
async function giftCard(userId: string) {
  const c = await db
      .prepare(
        `SELECT k.id, k.name FROM cards k
       WHERE k.active = 1 AND k.rarity = 'comun' AND k.course_id IS NULL AND k.id LIKE 'esp-%'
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
    // Lo que abre llega a su ritmo (una novedad por día de juego): puede abrirse ahora o «mañana»
    const step = g.opens ? (await pathOf({ id: userId, role: "alumno" })).find((x) => x.id === g.opens) : null;
    const now = step?.state === "open";
    return {
      reward: card ? g.rewardText.replace("un personaje", card) : g.rewardText,
      opens: now ? g.opensName : "",
      later: step && !now ? step.wait : null,
      emoji: g.opensEmoji,
      href: now && g.opens ? stepOf(g.opens).href : "/juego",
    };
  }, "u:" + userId);
}
