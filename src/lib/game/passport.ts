import "server-only";
import { randomBytes } from "node:crypto";
import { db, tx } from "@/lib/core/db";
import { UserError } from "@/lib/core/errors";
import { rankView, xpSql } from "@/lib/game/game-rank";
import { ACTIVE_WEEK_DAYS, LEVEL_MAX, levelLabel, levelOf, levelPrize, type LevelPrize } from "@/lib/game/vm-rules";
import { MAX_PROTECTORS, PROTECTOR_PRICE } from "@/lib/game/vm-cards";

/**
 * El pasaporte (docs/juego-vuelta-al-mundo.md, 9.5): tu nivel del 01 al 100 y el premio de cada nivel.
 * - Se sube con XP: lecciones, partidas y días que entras.
 * - Cada nivel trae un premio que se recoge una sola vez (aunque bajes y vuelvas a subir).
 * - Nunca se baja de nivel. Para que la gente vuelva, la semana activa: lecciones en ACTIVE_WEEK_DAYS días distintos
 *   de una semana dan Paúntos extra (XP.week) y un sobre (en vm.ts, onLessonDone).
 */

const uid = () => randomBytes(8).toString("hex");

/** Cuántos días distintos has hecho lecciones esta semana (de lunes a domingo). */
export async function weekDays(userId: string) {
  const r = (await db
    .prepare("SELECT COUNT(DISTINCT substr(completed_at, 1, 10)) AS n FROM lesson_progress WHERE user_id = ? AND completed_at::timestamp >= date_trunc('week', now() AT TIME ZONE 'UTC')")
    .get(userId)) as { n: number };
  return Number(r.n);
}

export type PassLevel = { level: number; prize: LevelPrize; state: "recogido" | "listo" | "cerrado" };

/** Todo para enseñar el pasaporte de un alumno. */
export async function passportView(userId: string) {
  const [rank, claimedRows, week] = await Promise.all([
    rankView(userId),
    db.prepare("SELECT level FROM pass_claims WHERE user_id = ?").all(userId) as Promise<{ level: number }[]>,
    weekDays(userId),
  ]);
  const claimed = new Set(claimedRows.map((r) => Number(r.level)));
  const levels: PassLevel[] = [];
  for (let L = 2; L <= LEVEL_MAX; L++)
    levels.push({ level: L, prize: levelPrize(L), state: claimed.has(L) ? "recogido" : L <= rank.level ? "listo" : "cerrado" });
  return {
    ...rank,
    levels,
    ready: levels.filter((l) => l.state === "listo").length,
    /** Días con lección esta semana (para la semana activa) y si ya la tienes. */
    week: Math.min(week, ACTIVE_WEEK_DAYS),
    weekDone: week >= ACTIVE_WEEK_DAYS,
  };
}

/** Cuántos premios tienes por recoger (para el punto rojo de la cabecera). Una sola consulta. */
export async function passReady(userId: string) {
  const r = (await db
    .prepare(`SELECT ${xpSql("?1")} AS xp, (SELECT COUNT(*) FROM pass_claims WHERE user_id = ?1) AS n`)
    .get(userId)) as { xp: number; n: number };
  return Math.max(0, levelOf(Number(r.xp)) - 1 - Number(r.n));
}

/** Recoge el premio de un nivel (o de todos los que tengas listos). Devuelve lo que te llevas. */
export async function claimLevels(user: { id: string; role: string }, which: number | "todos") {
  if (user.role === "admin") throw new UserError("Los administradores miran, pero no recogen premios.");
  const view = await passportView(user.id);
  const todo = view.levels.filter((l) => l.state === "listo" && (which === "todos" || l.level === which));
  if (!todo.length) {
    const l = view.levels.find((x) => x.level === which);
    if (which === "todos") throw new UserError("Ahora no tienes premios por recoger. Sube de nivel y vuelve.");
    throw new UserError(!l ? "Ese nivel no existe." : l.state === "recogido" ? "Este premio ya lo has recogido." : `Aún no has llegado al ${levelLabel(l.level)}.`);
  }
  const got: string[] = [];
  await tx(async () => {
    for (const { level: L, prize: p } of todo) {
      const r = await db.prepare("INSERT INTO pass_claims (user_id, level) VALUES (?, ?) ON CONFLICT DO NOTHING").run(user.id, L);
      if (!Number(r.changes)) continue;
      let coins = p.coins ?? 0;
      let label = p.label;
      for (let i = 1; i <= (p.packs ?? 0); i++)
        await db.prepare("INSERT INTO vm_packs (id, user_id, source, ref) VALUES (?, ?, 'pasaporte', ?) ON CONFLICT DO NOTHING").run(uid(), user.id, `${L}:${i}`);
      for (let i = 1; i <= (p.gold ?? 0); i++)
        await db.prepare("INSERT INTO vm_packs (id, user_id, source, ref) VALUES (?, ?, 'oro', ?) ON CONFLICT DO NOTHING").run(uid(), user.id, `pasaporte:${L}:${i}`);
      if (p.protector) {
        // Si ya tienes los 2 que caben (o aún no estás en un equipo), en su lugar te llevas monedas.
        const up = await db.prepare("UPDATE vm_members SET protectors = protectors + 1 WHERE user_id = ? AND protectors < ?").run(user.id, MAX_PROTECTORS);
        if (!Number(up.changes)) {
          coins += PROTECTOR_PRICE;
          label = `${PROTECTOR_PRICE} monedas (ya tenías los ${MAX_PROTECTORS} protectores que caben)`;
        }
      }
      if (p.frame) await db.prepare("UPDATE users SET frame = ? WHERE id = ?").run(p.frame, user.id);
      if (coins)
        await db
          .prepare("INSERT INTO coin_ledger (user_id, amount, kind, ref, note) VALUES (?, ?, 'pasaporte', ?, ?) ON CONFLICT DO NOTHING")
          .run(user.id, coins, String(L), `Pasaporte: ${levelLabel(L)}`);
      got.push(`${p.emoji} ${levelLabel(L)}: ${label}`);
    }
  }, "u:" + user.id);
  return got;
}
