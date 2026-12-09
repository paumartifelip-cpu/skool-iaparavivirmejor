import "server-only";
import { randomBytes } from "node:crypto";
import { db, tx } from "@/lib/core/db";
import { UserError } from "@/lib/core/errors";
import { dayKey } from "@/lib/game/game";
import { rankView, xpSql } from "@/lib/game/game-rank";
import { LEVEL_IDLE_DAYS, LEVEL_MAX, LEVEL_WARN_DAYS, levelCost, levelLabel, levelOf, levelPrize, type LevelPrize } from "@/lib/game/vm-rules";
import { MAX_PROTECTORS, PROTECTOR_PRICE } from "@/lib/game/vm-cards";

/**
 * El pasaporte (docs/juego-vuelta-al-mundo.md, 9.5): tu nivel del 01 al 100 y el premio de cada nivel.
 * - Se sube con XP: lecciones, partidas y días que entras.
 * - Cada nivel trae un premio que se recoge una sola vez (aunque bajes y vuelvas a subir).
 * - Si pasas LEVEL_IDLE_DAYS sin aprender, cada semana bajas un nivel. Lo recogido no se pierde.
 */

const uid = () => randomBytes(8).toString("hex");

/** Días desde tu última lección (o desde que entraste en la escuela, si aún no has hecho ninguna). */
async function idleDays(userId: string) {
  const r = (await db
    .prepare("SELECT COALESCE((SELECT MAX(completed_at) FROM lesson_progress WHERE user_id = ?1), (SELECT created_at FROM users WHERE id = ?1)) AS last")
    .get(userId)) as { last: string | null };
  if (!r.last) return 0;
  return Math.max(0, Math.floor((Date.now() - Date.parse(r.last.replace(" ", "T") + "Z")) / 864e5));
}

export type PassLevel = { level: number; prize: LevelPrize; state: "recogido" | "listo" | "cerrado" };

/** Todo para enseñar el pasaporte de un alumno. */
export async function passportView(userId: string) {
  const [rank, claimedRows, idle, lost] = await Promise.all([
    rankView(userId),
    db.prepare("SELECT level FROM pass_claims WHERE user_id = ?").all(userId) as Promise<{ level: number }[]>,
    idleDays(userId),
    db.prepare("SELECT from_level, at FROM pass_decay WHERE user_id = ? ORDER BY at DESC LIMIT 1").get(userId) as Promise<{ from_level: number; at: string } | undefined>,
  ]);
  const claimed = new Set(claimedRows.map((r) => Number(r.level)));
  const levels: PassLevel[] = [];
  for (let L = 2; L <= LEVEL_MAX; L++)
    levels.push({ level: L, prize: levelPrize(L), state: claimed.has(L) ? "recogido" : L <= rank.level ? "listo" : "cerrado" });
  return {
    ...rank,
    levels,
    ready: levels.filter((l) => l.state === "listo").length,
    idle,
    /** Días que quedan antes de empezar a bajar (0 = ya está bajando cada semana). */
    idleLeft: Math.max(0, LEVEL_IDLE_DAYS - idle),
    warn: idle >= LEVEL_WARN_DAYS && rank.level > 1,
    lostRecently: lost && Date.now() - Date.parse(lost.at.replace(" ", "T") + "Z") < 8 * 864e5 ? Number(lost.from_level) : null,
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
  });
  return got;
}

/**
 * Bajar de nivel por no aprender: una vez por semana (la llama el mantenimiento del juego).
 * A quien lleva LEVEL_IDLE_DAYS o más sin hacer ninguna lección le quita la XP de un nivel (nunca baja del 1).
 */
export async function passDecay() {
  const today = dayKey();
  const d = new Date(today + "T12:00:00Z");
  const week = new Date(d.getTime() - ((d.getUTCDay() + 6) % 7) * 864e5).toISOString().slice(0, 10);
  const done = (await db.prepare("SELECT value FROM vm_meta WHERE key = 'pass_week'").get()) as { value: string } | undefined;
  if (done?.value === week) return;
  await tx(async () => {
    const r = await db
      .prepare("INSERT INTO vm_meta (key, value) VALUES ('pass_week', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value WHERE vm_meta.value <> excluded.value")
      .run(week);
    if (!Number(r.changes)) return; // otra visita ya lo está haciendo
    const idle = (await db
      .prepare(
        `SELECT u.id, ${xpSql("u.id")} AS xp FROM users u
         WHERE u.role <> 'admin'
           AND COALESCE((SELECT MAX(completed_at) FROM lesson_progress WHERE user_id = u.id), u.created_at) < datetime('now', ?)`,
      )
      .all(`-${LEVEL_IDLE_DAYS} days`)) as { id: string; xp: number }[];
    for (const u of idle) {
      const L = levelOf(Number(u.xp));
      if (L <= 1) continue;
      const lose = Math.min(Number(u.xp), levelCost(L - 1));
      const ins = await db.prepare("INSERT INTO pass_decay (user_id, week, xp, from_level) VALUES (?, ?, ?, ?) ON CONFLICT DO NOTHING").run(u.id, week, lose, L);
      if (!Number(ins.changes)) continue;
      await db
        .prepare("INSERT INTO game_notices (user_id, code, emoji, title, text, href) VALUES (?, ?, '📉', ?, ?, '/classroom') ON CONFLICT DO NOTHING")
        .run(
          u.id,
          `pass:down:${week}`,
          `Has bajado al ${levelLabel(levelOf(Number(u.xp) - lose))}`,
          `Llevas más de ${LEVEL_IDLE_DAYS} días sin hacer ninguna lección. Haz una y dejas de bajar.`,
        );
    }
  });
}
