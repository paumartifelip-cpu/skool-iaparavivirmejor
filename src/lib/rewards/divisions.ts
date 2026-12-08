import "server-only";
import { db, tx } from "@/lib/core/db";
import { NOT_RANKED } from "@/lib/rewards/coins";
import { weeks } from "@/lib/rewards/weekly";

/**
 * Divisiones (como en los juegos de fútbol): de la 10 (donde empieza todo el mundo) a la 1.
 * Cada semana compites con los de tu división por monedas ganadas aprendiendo.
 * - Los mejores (zona de ascenso) suben.
 * - Quien casi no ha hecho nada (zona de descenso) baja.
 * - El resto se queda. Llegar arriba cuesta; mantenerse, más.
 */

export const TOP_DIVISION = 1;
export const START_DIVISION = 10;
export const PROMOTE_PCT = 0.25; // sube el 25 % mejor de cada división…
export const PROMOTE_MIN = 40; // …si ha ganado al menos esto en la semana
export const KEEP_MIN = 15; // por debajo de esto, bajas
export const promoPrize = (div: number) => 20 * (11 - div); // al subir a la división N

export const DIVISION_COLORS = [
  "",
  "linear-gradient(135deg,#ffe27a,#d4a017)", // 1
  "linear-gradient(135deg,#d9b3ff,#8a3ffc)",
  "linear-gradient(135deg,#9ad0ff,#2f7bff)",
  "linear-gradient(135deg,#8ff0c8,#1fa37a)",
  "linear-gradient(135deg,#ffb3c7,#e0245e)",
  "linear-gradient(135deg,#ffd0a3,#e8730c)",
  "linear-gradient(135deg,#e4ecf7,#8e9aab)",
  "linear-gradient(135deg,#e8c6a8,#a0623a)",
  "linear-gradient(135deg,#d6d6db,#8a8a92)",
  "linear-gradient(135deg,#c9ccd6,#5d6270)", // 10
];

async function ensure(userId: string) {
  await db.prepare("INSERT INTO user_division (user_id) VALUES (?) ON CONFLICT DO NOTHING").run(userId);
}

/** Todos los alumnos (no admins) empiezan en la División 10. */
async function ensureAll() {
  await db.prepare("INSERT INTO user_division (user_id) SELECT id FROM users WHERE role <> 'admin' ON CONFLICT DO NOTHING").run();
}

export async function divisionOf(userId: string) {
  await ensure(userId);
  return await db.prepare("SELECT division, best FROM user_division WHERE user_id = ?").get(userId) as { division: number; best: number };
}

const coinsSql = `SELECT COALESCE(SUM(e.coins), 0) FROM coin_events e WHERE e.user_id = d.user_id AND e.coins > 0
  AND e.source NOT IN ${NOT_RANKED} AND e.at >= ? AND e.at < ?`;

/** Cierra la semana pasada: ascensos y descensos (una sola vez, aunque entren muchos a la vez). */
export async function settleDivisions() {
  const { now, last } = weeks();
  await ensureAll();
  if (await db.prepare("SELECT 1 FROM division_weeks WHERE week = ?").get(last.key)) return;
  await tx(async () => {
        if (!(await db.prepare("INSERT INTO division_weeks (week) VALUES (?) ON CONFLICT DO NOTHING").run(last.key)).changes) return;
        // Todos los alumnos (no admins) que tienen división
        const rows = await db
              .prepare(
                `SELECT d.user_id, d.division, d.best, (${coinsSql}) AS coins FROM user_division d JOIN users u ON u.id = d.user_id WHERE u.role <> 'admin'`,
              )
              .all(last.since, now.since) as { user_id: string; division: number; best: number; coins: number }[];
        const byDiv = new Map<number, typeof rows>();
        for (const r of rows) byDiv.set(r.division, [...(byDiv.get(r.division) ?? []), r]);
        const upd = db.prepare("UPDATE user_division SET division = ?, best = LEAST(best, ?) WHERE user_id = ?");
        const log = db.prepare("INSERT INTO division_log (user_id, week, from_div, to_div) VALUES (?, ?, ?, ?) ON CONFLICT DO NOTHING");
        const prize = db.prepare("INSERT INTO coin_ledger (user_id, amount, kind, ref, note, created_at) VALUES (?, ?, 'division', ?, ?, ?) ON CONFLICT DO NOTHING");
        const notice = db.prepare("INSERT INTO game_notices (user_id, code, emoji, title, text, href) VALUES (?, ?, ?, ?, ?, '/juego/division') ON CONFLICT DO NOTHING");
        for (const [div, list] of byDiv) {
          list.sort((a, b) => b.coins - a.coins);
          const up = Math.max(1, Math.ceil(list.length * PROMOTE_PCT));
          for (const [i, r] of list.entries()) {
            let to = div;
            if (div > TOP_DIVISION && i < up && r.coins >= PROMOTE_MIN) to = div - 1;
            else if (div < START_DIVISION && r.coins < KEEP_MIN) to = div + 1;
            if (to === div) continue;
            await upd.run(to, to, r.user_id);
            await log.run(r.user_id, last.key, div, to);
            if (to < div) {
              await prize.run(r.user_id, promoPrize(to), last.key, `Ascenso a la División ${to}`, now.since);
              await notice.run(r.user_id, `div:${last.key}`, "⬆️", `¡Subes a la División ${to}!`, `Fuiste de los mejores de tu división. Te llevas ${promoPrize(to)} monedas.`);
            } else {
              await notice.run(r.user_id, `div:${last.key}`, "⬇️", `Bajas a la División ${to}`, "La semana pasada casi no aprendiste. ¡Esta semana puedes volver a subir!");
            }
          }
        }
      });
}

export type DivRow = { user_id: string; name: string; avatar: string | null; coins: number };

/** Tu división esta semana: la tabla con quién sube y quién baja. */
export async function divisionTable(userId: string) {
  await ensureAll();
  const me = await divisionOf(userId);
  const { now } = weeks();
  const rows = await db
      .prepare(
        `SELECT d.user_id, u.name, u.avatar, (${coinsSql}) AS coins FROM user_division d JOIN users u ON u.id = d.user_id
       WHERE d.division = ? AND u.role <> 'admin' ORDER BY coins DESC, u.name LIMIT 200`,
      )
      .all(now.since, "9999", me.division) as DivRow[];
  const up = me.division > TOP_DIVISION ? Math.max(1, Math.ceil(rows.length * PROMOTE_PCT)) : 0;
  const zone = (r: DivRow, i: number): "up" | "down" | "safe" =>
    i < up && r.coins >= PROMOTE_MIN ? "up" : me.division < START_DIVISION && r.coins < KEEP_MIN ? "down" : "safe";
  const lastMove = await db.prepare("SELECT from_div, to_div, week FROM division_log WHERE user_id = ? ORDER BY week DESC LIMIT 1").get(userId) as
    | { from_div: number; to_div: number; week: string }
    | undefined;
  return { division: me.division, best: me.best, rows: rows.map((r, i) => ({ ...r, zone: zone(r, i) })), endsAt: now.endsAt, lastMove };
}

/** Cuántos alumnos hay en cada división (para la escalera). */
export async function divisionCounts(): Promise<Map<number, number>> {
  const rows = await db
      .prepare("SELECT d.division, COUNT(*) AS n FROM user_division d JOIN users u ON u.id = d.user_id WHERE u.role <> 'admin' GROUP BY d.division")
      .all() as { division: number; n: number }[];
  return new Map(rows.map((r) => [r.division, r.n]));
}
