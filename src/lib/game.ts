import "server-only";
import { randomInt } from "node:crypto";
import { CARD_ORDER } from "./cards";
import { buildingLevel } from "./city";
import { db } from "./db";
import { UserError } from "./errors";
import { eventRollMult } from "./game-events";
import {
  CASINO_DAYS,
  CONSOLATION_AFTER,
  CONSOLATION_COINS,
  diceFor,
  familyMult,
  OBSERVATORY_MULT,
  rollPay,
  ROLL_HOUR,
  ROLL_TZ,
} from "./game-rules";

/** El juego de la escuela: la tirada diaria, las familias de cromos y el escudo de los que aprenden. */

// ---------- Horas (España) ----------

const fmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: ROLL_TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  hourCycle: "h23",
});

function parts(d: Date) {
  const p = Object.fromEntries(fmt.formatToParts(d).map((x) => [x.type, x.value]));
  return { day: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour) };
}

/** Día en España (AAAA-MM-DD). */
export const dayKey = (d = new Date()) => parts(d).day;

/** Instante (UTC) en que son las `hour`:00 en España del día dado. */
export function madridAt(day: string, hour: number): Date {
  const [y, m, d] = day.split("-").map(Number);
  const guess = Date.UTC(y, m - 1, d, hour);
  const shown = parts(new Date(guess));
  const diffH = (Date.parse(shown.day) - Date.parse(day)) / 36e5 + shown.hour - hour;
  return new Date(guess - diffH * 36e5);
}

const addDays = (day: string, n: number) => new Date(Date.parse(day) + n * 864e5).toISOString().slice(0, 10);
const sqlDate = (d: Date) => d.toISOString().slice(0, 19).replace("T", " ");

export const rollAt = (day: string) => madridAt(day, ROLL_HOUR);

/** Primer día del juego: no hay tiradas de antes. */
export const GAME_START = "2026-12-03";

/** ¿Ya ha salido la tirada de hoy? Y cuándo es la próxima. */
export function rollClock(now = new Date()) {
  const today = dayKey(now);
  const out = now.getTime() >= rollAt(today).getTime();
  return { today, out, nextAt: (out ? rollAt(addDays(today, 1)) : rollAt(today)).toISOString() };
}

// ---------- La tirada ----------

export type Roll = { day: string; d1: number; d2: number; sum: number };

/** La tirada de un día. Se tira (de verdad, al azar) la primera vez que alguien la mira después de las 20:00. */
export function getRoll(day: string): Roll | null {
  if (day < GAME_START || Date.now() < rollAt(day).getTime()) return null;
  db.prepare("INSERT OR IGNORE INTO game_rolls (day, d1, d2) VALUES (?, ?, ?)").run(day, randomInt(1, 7), randomInt(1, 7));
  const r = db.prepare("SELECT day, d1, d2 FROM game_rolls WHERE day = ?").get(day) as Omit<Roll, "sum">;
  return { ...r, sum: r.d1 + r.d2 };
}

export function recentRolls(n = 7): Roll[] {
  const { today, out } = rollClock();
  const days = Array.from({ length: n }, (_, i) => addDays(today, -i - (out ? 0 : 1)));
  return days.map(getRoll).filter((r): r is Roll => !!r);
}

// ---------- Cromos, números y familias ----------

export type GameCard = {
  id: string;
  number: number;
  dice: number;
  name: string;
  image: string | null;
  focus: number;
  rarity: string;
  shelf: string | null;
};

/** Todos los cromos del álbum con su número de dado (mismo orden que el álbum). */
export function gameCards(): GameCard[] {
  const rows = db
    .prepare(
      `SELECT k.id, k.name, COALESCE(k.image, c.cover) AS image, k.focus, k.rarity, c.shelf AS shelf
       FROM cards k LEFT JOIN courses c ON c.id = k.course_id
       WHERE k.active = 1 AND (k.course_id IS NULL OR c.published = 1) ${CARD_ORDER}`,
    )
    .all() as Omit<GameCard, "number" | "dice">[];
  return rows.map((r, i) => ({ ...r, number: i + 1, dice: diceFor(i + 1) }));
}

export type MyCard = GameCard & { level: number; holo: boolean; unlocked_at: string; mult: number };

/** Mis cromos con su nivel, su familia y su multiplicador. */
export function myGameCards(userId: string, all = gameCards()): MyCard[] {
  const owned = db
    .prepare("SELECT card_id, level, holo_at, unlocked_at FROM user_cards WHERE user_id = ?")
    .all(userId) as { card_id: string; level: number; holo_at: string | null; unlocked_at: string }[];
  const byId = new Map(owned.map((o) => [o.card_id, o]));
  const mine = all.filter((c) => byId.has(c.id));
  const perShelf = new Map<string, number>();
  for (const c of mine) if (c.shelf) perShelf.set(c.shelf, (perShelf.get(c.shelf) ?? 0) + 1);
  return mine.map((c) => {
    const o = byId.get(c.id)!;
    return {
      ...c,
      level: o.level,
      holo: !!o.holo_at,
      unlocked_at: o.unlocked_at,
      mult: c.shelf ? familyMult(perShelf.get(c.shelf) ?? 1) : 1,
    };
  });
}

/** Multiplicador de familia de cada cromo que tengo (para lo que producen cada día). */
export function familyMultipliers(userId: string): Map<string, number> {
  return new Map(myGameCards(userId).map((c) => [c.id, c.mult]));
}

export type Family = { shelf: string; cards: (GameCard & { mine: boolean })[]; owned: number; mult: number };

export function myFamilies(userId: string): Family[] {
  const all = gameCards();
  const mine = new Set(myGameCards(userId, all).map((c) => c.id));
  const shelves = new Map<string, Family>();
  for (const c of all) {
    if (!c.shelf) continue;
    const f = shelves.get(c.shelf) ?? { shelf: c.shelf, cards: [], owned: 0, mult: 1 };
    f.cards.push({ ...c, mine: mine.has(c.id) });
    if (mine.has(c.id)) f.owned++;
    shelves.set(c.shelf, f);
  }
  return [...shelves.values()]
    .map((f) => ({ ...f, mult: familyMult(f.owned) }))
    .sort((a, b) => b.owned - a.owned || b.cards.length - a.cards.length);
}

// ---------- Cobrar la tirada ----------

/** `single`: cobra por el Observatorio (su número salió en un solo dado). `event`: ×2 del evento de la semana. */
export type Hit = MyCard & { pay: number; single: boolean; event: number };

/** Los cromos que cobran en una tirada (solo los que ya tenía antes de las 20:00 de ese día). */
export function hitsFor(userId: string, roll: Roll, cutoff = rollAt(roll.day)): Hit[] {
  const before = sqlDate(cutoff);
  const obs = OBSERVATORY_MULT[buildingLevel(userId, "observatorio")] ?? 0;
  const out: Hit[] = [];
  for (const c of myGameCards(userId)) {
    if (c.unlocked_at > before) continue;
    const event = eventRollMult(roll.day, c.shelf);
    const base = rollPay(c.dice, c.level, c.holo, c.mult);
    if (c.dice === roll.sum) out.push({ ...c, pay: base * event, single: false, event });
    else if (obs && (c.dice === roll.d1 || c.dice === roll.d2)) out.push({ ...c, pay: Math.max(1, Math.round(base * obs)) * event, single: true, event });
  }
  return out;
}

const claimed = (userId: string, day: string) =>
  db.prepare("SELECT amount FROM coin_ledger WHERE user_id = ? AND kind = 'tirada' AND ref = ?").get(userId, day) as
    | { amount: number }
    | undefined;

const consolationOn = (userId: string, day: string) =>
  (db.prepare("SELECT amount FROM coin_ledger WHERE user_id = ? AND kind = 'consuelo' AND ref = ?").get(userId, day) as
    | { amount: number }
    | undefined)?.amount ?? 0;

/** ¿Lleva 5 tiradas seguidas sin cobrar (desde el último consuelo)? */
function needsConsolation(userId: string, day: string) {
  const lastC =
    (db.prepare("SELECT MAX(ref) AS r FROM coin_ledger WHERE user_id = ? AND kind = 'consuelo'").get(userId) as { r: string | null }).r ?? "";
  const prev = db
    .prepare("SELECT amount FROM coin_ledger WHERE user_id = ? AND kind = 'tirada' AND ref > ? AND ref < ? ORDER BY ref DESC LIMIT ?")
    .all(userId, lastC, day, CONSOLATION_AFTER) as { amount: number }[];
  return prev.length === CONSOLATION_AFTER && prev.every((r) => r.amount === 0);
}

function payRoll(userId: string, roll: Roll) {
  const hits = hitsFor(userId, roll);
  const total = hits.reduce((n, h) => n + h.pay, 0);
  // Se apunta aunque sea 0: así sabemos que ya ha visto esa tirada.
  const r = db.prepare("INSERT OR IGNORE INTO coin_ledger (user_id, amount, kind, ref, note) VALUES (?, ?, 'tirada', ?, ?)").run(
    userId,
    total,
    roll.day,
    `Salió el ${roll.sum}`,
  );
  // La mala suerte frustra: tras 5 tiradas seguidas sin cobrar, la siguiente da algo seguro (si ya tiene cromos).
  let consolation = 0;
  if (Number(r.changes) && total === 0 && myGameCards(userId).length && needsConsolation(userId, roll.day)) {
    consolation = CONSOLATION_COINS;
    db.prepare("INSERT OR IGNORE INTO coin_ledger (user_id, amount, kind, ref, note) VALUES (?, ?, 'consuelo', ?, ?)").run(
      userId,
      consolation,
      roll.day,
      "5 tiradas sin suerte",
    );
  }
  return { hits, total, consolation };
}

/** Cobra las tiradas de días anteriores que no había visto (hasta 7 días). */
export function settleMissedRolls(userId: string) {
  const { today } = rollClock();
  const got: { day: string; sum: number; total: number }[] = [];
  for (let i = 1; i <= 7; i++) {
    const day = addDays(today, -i);
    if (claimed(userId, day)) continue;
    const roll = getRoll(day);
    if (!roll) continue;
    const { total } = payRoll(userId, roll);
    if (total > 0) got.push({ day, sum: roll.sum, total });
  }
  return got;
}

/** Estado de la tirada de hoy para un miembro. */
export function todayRoll(userId: string) {
  const clock = rollClock();
  const roll = clock.out ? getRoll(clock.today) : null;
  const seen = roll ? claimed(userId, clock.today) : undefined;
  return {
    ...clock,
    roll,
    seen: !!seen,
    hits: roll && seen ? hitsFor(userId, roll) : [],
    total: seen?.amount ?? 0,
    consolation: roll && seen ? consolationOn(userId, clock.today) : 0,
  };
}

/** Ver la tirada de hoy: cobra lo que toque (una sola vez). */
export function claimTodayRoll(userId: string) {
  const { today, out } = rollClock();
  if (!out) throw new UserError("La tirada de hoy todavía no ha salido: es a las 20:00.");
  const roll = getRoll(today)!;
  const before = claimed(userId, today);
  if (before) return { roll, hits: hitsFor(userId, roll), total: before.amount, consolation: consolationOn(userId, today), already: true };
  return { roll, ...payRoll(userId, roll), already: false };
}

/** ¿Tiene la tirada de hoy sin mirar? (para el puntito rojo de la pestaña). */
export function rollWaiting(userId: string) {
  const { today, out } = rollClock();
  return out && !claimed(userId, today);
}

// ---------- El escudo ----------

/** Quien ha completado una lección hoy (hora de España) está protegido de los piques. */
export function shieldedToday(userId: string) {
  const since = sqlDate(madridAt(dayKey(), 0));
  return !!db.prepare("SELECT 1 FROM lesson_progress WHERE user_id = ? AND completed_at >= ? LIMIT 1").get(userId, since);
}

/** Lo que cobró en la tirada de un día (0 si no le tocó o no la ha visto). */
export function wonOn(userId: string, day: string) {
  return claimed(userId, day)?.amount ?? 0;
}

// ---------- El casino: repetir tu tirada ----------

const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);

/** Si puede repetir hoy su tirada con el casino y cuándo podrá la próxima vez. */
export function rerollState(userId: string) {
  const level = buildingLevel(userId, "casino");
  const { today, out } = rollClock();
  const last = (db.prepare("SELECT MAX(ref) AS r FROM coin_ledger WHERE user_id = ? AND kind = 'reroll'").get(userId) as { r: string | null }).r;
  const every = CASINO_DAYS[level] ?? 0;
  const wait = last && every ? Math.max(0, every - daysBetween(last, today)) : 0;
  const usedToday = last === today;
  return { level, every, wait, usedToday, can: level > 0 && out && !!claimed(userId, today) && wait === 0 && !usedToday };
}

/** Repite la tirada con dados propios: si sale mejor que la de la escuela, cobra la diferencia. */
export function rerollToday(userId: string) {
  const st = rerollState(userId);
  if (!st.level) throw new UserError("Primero construye el Casino en tu ciudad.");
  const { today, out } = rollClock();
  if (!out) throw new UserError("La tirada de hoy todavía no ha salido.");
  const seen = claimed(userId, today);
  if (!seen) throw new UserError("Primero mira la tirada de hoy.");
  if (st.usedToday) throw new UserError("Hoy ya has repetido tu tirada.");
  if (st.wait) throw new UserError(`Podrás repetir otra vez dentro de ${st.wait} ${st.wait === 1 ? "día" : "días"}.`);
  const d1 = randomInt(1, 7);
  const d2 = randomInt(1, 7);
  const roll = { day: today, d1, d2, sum: d1 + d2 };
  const hits = hitsFor(userId, roll, new Date());
  const total = hits.reduce((n, h) => n + h.pay, 0);
  const extra = Math.max(0, total - seen.amount);
  db.prepare("INSERT OR IGNORE INTO coin_ledger (user_id, amount, kind, ref, note) VALUES (?, ?, 'reroll', ?, ?)").run(
    userId,
    extra,
    today,
    `Salió el ${roll.sum}`,
  );
  return { ...roll, total, extra, before: seen.amount, hits };
}
