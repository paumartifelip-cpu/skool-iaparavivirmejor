import "server-only";
import { randomBytes, randomInt } from "node:crypto";
import { balanceOf } from "@/lib/rewards/coins";
import { copiesOf } from "@/lib/courses/copies";
import { pathOf } from "@/lib/game/game-path";
import { rankOf, xpOf } from "@/lib/game/game-rank";
import { levelFor } from "@/lib/rewards/levels";
import { db, tx } from "@/lib/core/db";
import { defer } from "@/lib/core/defer";
import { notifyUserByEmail } from "@/lib/core/email";
import { UserError } from "@/lib/core/errors";
import { dayKey } from "@/lib/game/game";
import { dayStart } from "@/lib/core/today";
import WORLD_DATA from "@/lib/game/world-data.json";
import type { Country } from "@/lib/game/world-rules";
import {
  ABILITIES,
  abilityText,
  EQUIPO_DAY_MAX,
  ACTIVE_DAYS,
  ACTIVE_WEEK_DAYS,
  WALL_OVER,
  DAILY_LESSON_COINS,
  DAILY_WIN_COINS,
  XP,
  ATTACKS_PER_DAY,
  CAPITALS,
  DECAY_AFTER_DAYS,
  DEFEND_HOURS,
  GRACE_MS,
  isTeam,
  SQUAD_SLOT_LEVEL,
  SQUAD_SLOT_MASTER,
  SQUAD_SLOTS,
  type SquadSlotId,
  MAX_DAMAGE,
  LEADER_GAP,
  maxDef,
  worldScale,
  MAX_NOTICES_PER_DAY,
  MAX_OPEN_RETOS,
  MAX_PENDING_DEFENSES,
  NEW_DAYS,
  PRIZE,
  scaled,
  QUESTION_MS,
  MAX_EXTRA_MS,
  QUESTIONS,
  questionPoints,
  RESCUE_HOURS,
  REVENGE_HOURS,
  startDefense,
  TEAM_IDS,
  TEAMS,
  UNLOCKS,
  GAME_CHAR,
  SEASON_AWARD_REPEAT,
  SEASON_AWARDS,
  SEASON_PRIZES,
  seasonOf,
  seasonRange,
  TIER_ORDER,
  tierOf,
  ruletaSlots,
  WIN_FREE,
  WIN_FREE_NEW,
  type AbilityId,
  type TeamId,
  type UnlockId,
} from "@/lib/game/vm-rules";

/**
 * «La vuelta al mundo»: el motor del juego. Todo lo decide el servidor (docs/juego-vuelta-al-mundo.md).
 * Las horas son siempre las del servidor; el navegador solo enseña y envía lo que pulsas.
 */

type Who = { id: string; role: string };

export const WORLD = WORLD_DATA as Country[];
const BY_ID = new Map(WORLD.map((c) => [c.id, c]));
export const countryOf = (id: unknown) => (typeof id === "string" ? BY_ID.get(id) : undefined);
export const countryName = (id: string) => BY_ID.get(id)?.name ?? id;

const sql = (ms: number) => new Date(ms).toISOString().slice(0, 19).replace("T", " ");
const parseSql = (s: string) => Date.parse(s.replace(" ", "T") + (s.endsWith("Z") ? "" : "Z"));
const uid = () => randomBytes(8).toString("hex");

// ---------- Equipos ----------

export async function teamOf(userId: string): Promise<TeamId | null> {
  const r = await db.prepare("SELECT team FROM vm_members WHERE user_id = ?").get(userId) as { team: string } | undefined;
  return r && isTeam(r.team) ? r.team : null;
}

const activeSince = () => sql(Date.now() - ACTIVE_DAYS * 864e5);

/** Activos de cada equipo: han entrado en la web en los últimos 14 días. */
async function teamCounts() {
  const rows = await db
      .prepare(
        `SELECT m.team, COUNT(*) AS total, SUM(CASE WHEN u.last_seen_at >= ? THEN 1 ELSE 0 END) AS active
       FROM vm_members m JOIN users u ON u.id = m.user_id GROUP BY m.team`,
      )
      .all(activeSince()) as { team: string; total: number; active: number }[];
  const m = new Map(rows.map((r) => [r.team, r]));
  return TEAM_IDS.map((t) => ({ team: t, total: m.get(t)?.total ?? 0, active: m.get(t)?.active ?? 0 }));
}

/** Le toca equipo la primera vez que abre el juego: el que tenga menos activos (2). Los administradores no tienen. */
export async function ensureMember(user: Who): Promise<TeamId | null> {
  if (user.role === "admin") return null;
  const cur = await teamOf(user.id);
  if (cur) return cur;
  return tx(async () => {
    const again = await teamOf(user.id);
    if (again) return again;
    const c = await teamCounts();
    const minA = Math.min(...c.map((x) => x.active));
    let pool = c.filter((x) => x.active === minA);
    const minT = Math.min(...pool.map((x) => x.total));
    pool = pool.filter((x) => x.total === minT);
    const team = pool[randomInt(pool.length)].team;
    await db.prepare("INSERT INTO vm_members (user_id, team) VALUES (?, ?)").run(user.id, team);
    // Los personajes que ya tenía no se presentan uno a uno (9.3)
    await db.prepare("INSERT INTO vm_intro (user_id, card_id, seen_at) SELECT user_id, card_id, datetime('now') FROM user_cards WHERE user_id = ? ON CONFLICT DO NOTHING").run(user.id);
    return team;
  }, "vm", "u:" + user.id);
}

export async function teamMembers(team: TeamId) {
  return await db
      .prepare(
        `SELECT u.id, u.name, u.avatar, u.last_seen_at FROM vm_members m JOIN users u ON u.id = m.user_id
       WHERE m.team = ? ORDER BY u.last_seen_at DESC NULLS LAST, u.name`,
      )
      .all(team) as { id: string; name: string; avatar: string | null; last_seen_at: string | null }[];
}

/** Primera semana: lleva menos de 7 días en el juego (no en la escuela: se puede entrar hoy y empezar a jugar en un mes). */
export async function isNewbie(userId: string) {
  const r = await db.prepare("SELECT joined_at FROM vm_members WHERE user_id = ?").get(userId) as { joined_at: string } | undefined;
  return !!r && Date.now() - parseSql(r.joined_at) < NEW_DAYS * 864e5;
}

// ---------- Personajes y habilidades ----------

export type Power = { ability: AbilityId; value: number; card: string };
export type Powers = Partial<Record<AbilityId, Power>>;

type CardRow = { id: string; name: string; image: string | null; focus: number; rarity: string; ability: string; shelf: string | null; course_id: string | null; course_title: string | null };

/** Habilidad de un personaje: solo los del juego tienen (5.2). Los del álbum dan monedas. */
export function abilityOf(card: { id?: string }): AbilityId | null {
  return (card.id && GAME_CHAR[card.id]?.ability) || null;
}
/** El número de su habilidad (cada personaje del juego tiene el suyo, para siempre). */
export const abilityNum = (id: string) => GAME_CHAR[id]?.value ?? 0;

export type MyCard = CardRow & { holo: boolean; ab: AbilityId | null; text: string | null };

/** Tus personajes del juego, de mejor a peor (Oro, Plata, Normal). */
export async function myCards(userId: string): Promise<MyCard[]> {
  const rows = (await db
    .prepare(
      `SELECT k.id, k.name, COALESCE(k.image, c.cover) AS image, k.focus, k.rarity, k.ability, c.shelf, k.course_id, c.title AS course_title,
         uc.holo_at IS NOT NULL AS holo
       FROM user_cards uc JOIN cards k ON k.id = uc.card_id LEFT JOIN courses c ON c.id = k.course_id
       WHERE uc.user_id = ? AND k.course_id IS NULL`,
    )
    .all(userId)) as (CardRow & { holo: number })[];
  return rows
    .filter((r) => GAME_CHAR[r.id])
    .map((r) => {
      const ab = abilityOf(r);
      return { ...r, holo: !!r.holo, ab, text: ab ? abilityText(ab, abilityNum(r.id)) : null };
    })
    .sort((a, b) => TIER_ORDER.indexOf(tierOf(b.rarity)) - TIER_ORDER.indexOf(tierOf(a.rarity)) || a.name.localeCompare(b.name, "es"));
}

/** Qué huecos del equipo tiene abiertos (empieza con 1; los demás se ganan en partes distintas del juego). */
export async function squadSlotsOf(userId: string): Promise<{ id: SquadSlotId; emoji: string; text: string; href: string; open: boolean }[]> {
  const [xp, r, kept] = await Promise.all([
    xpOf(userId),
    db
      .prepare(
        `SELECT
           EXISTS (SELECT 1 FROM vm_attacks WHERE user_id = ?1 AND status = 'terminado' AND won = 1) AS partida,
           EXISTS (SELECT 1 FROM streak_temples WHERE user_id = ?1) AS huevo`,
      )
      .get(userId) as Promise<{ partida: unknown; huevo: unknown }>,
    db.prepare("SELECT code FROM vm_unlocks WHERE user_id = ? AND code LIKE 'hueco:%'").all(userId) as Promise<{ code: string }[]>,
  ]);
  const level = levelFor(xp);
  const done: Record<SquadSlotId, boolean> = {
    inicio: true,
    partida: !!Number(r.partida),
    huevo: !!Number(r.huevo),
    nivel: level >= SQUAD_SLOT_LEVEL,
    maestro: level >= SQUAD_SLOT_MASTER,
  };
  // Lo que se abre no se vuelve a cerrar (aunque luego bajes de nivel por no estudiar)
  const have = new Set(kept.map((k) => k.code.slice(6)));
  const fresh = SQUAD_SLOTS.filter((s) => s.id !== "inicio" && done[s.id] && !have.has(s.id));
  if (fresh.length) {
    const add = db.prepare("INSERT INTO vm_unlocks (user_id, code, seen_at) VALUES (?, ?, datetime('now')) ON CONFLICT DO NOTHING");
    await Promise.all(fresh.map((s) => add.run(userId, `hueco:${s.id}`)));
  }
  return SQUAD_SLOTS.map((s) => ({ ...s, open: done[s.id] || have.has(s.id) }));
}

/** Cuántos huecos tiene abiertos en su equipo. */
export const squadSizeOf = async (userId: string) => (await squadSlotsOf(userId)).filter((s) => s.open).length;

/**
 * IDs de los personajes del juego equipados actualmente (los huecos que tenga abiertos).
 * Si todavía no ha elegido equipo manualmente (`active_cards IS NULL`), se equipan automáticamente sus mejores (tantos como huecos abiertos).
 */
export async function activeSquadOf(userId: string): Promise<string[]> {
  const [mine, row, size] = await Promise.all([
    myCards(userId),
    db.prepare("SELECT active_cards FROM users WHERE id = ?").get(userId) as Promise<{ active_cards: string | null } | undefined>,
    squadSizeOf(userId),
  ]);
  const owned = new Set(mine.map((c) => c.id));
  if (row?.active_cards != null) {
    try {
      const parsed = JSON.parse(row.active_cards);
      if (Array.isArray(parsed)) {
        const clean: string[] = [];
        for (const id of parsed) {
          if (typeof id === "string" && owned.has(id) && !clean.includes(id)) clean.push(id);
          if (clean.length >= size) break;
        }
        return clean;
      }
    } catch {
      // fallback to top 3
    }
  }
  return mine.slice(0, size).map((c) => c.id);
}

/** Guarda el equipo activo (tantos huecos como le da su nivel) con personajes del juego que el alumno posee. */
export async function setActiveSquad(userId: string, ids: unknown): Promise<string[]> {
  if (!Array.isArray(ids)) throw new UserError("Equipo no válido.");
  const [cards, size] = await Promise.all([myCards(userId), squadSizeOf(userId)]);
  const mine = new Set(cards.map((c) => c.id));
  const clean: string[] = [];
  for (const raw of ids) {
    if (typeof raw !== "string") continue;
    if (!GAME_CHAR[raw] || !mine.has(raw)) throw new UserError("Solo puedes equipar personajes que ya tienes.");
    if (!clean.includes(raw)) clean.push(raw);
    if (clean.length > size) throw new UserError(`Ahora puedes llevar ${size} personajes en tu equipo.`);
  }
  await db.prepare("UPDATE users SET active_cards = ? WHERE id = ?").run(JSON.stringify(clean), userId);
  return clean;
}

/** Si el alumno tiene huecos libres en su equipo activo (< 3), equipa automáticamente el personaje nuevo. */
export async function autoEquipIfRoom(userId: string, cardId: string) {
  if (!GAME_CHAR[cardId]) return;
  const row = (await db.prepare("SELECT active_cards FROM users WHERE id = ?").get(userId)) as { active_cards: string | null } | undefined;
  if (!row || row.active_cards == null) return;
  try {
    const parsed = JSON.parse(row.active_cards);
    if (!Array.isArray(parsed) || parsed.includes(cardId) || parsed.length >= (await squadSizeOf(userId))) return;
    await db.prepare("UPDATE users SET active_cards = ? WHERE id = ?").run(JSON.stringify([...parsed, cardId]), userId);
  } catch {
    // ignore
  }
}

/** Las habilidades de tus personajes EQUIPADOS (los huecos que tenga abiertos). Si dos tienen la misma habilidad, cuenta la más fuerte. */
export async function powersOf(userId: string): Promise<Powers> {
  const [mine, active] = await Promise.all([myCards(userId), activeSquadOf(userId)]);
  const activeSet = new Set(active);
  const out: Powers = {};
  for (const c of mine) {
    if (!activeSet.has(c.id) || !c.ab) continue;
    const value = abilityNum(c.id);
    if (!out[c.ab] || value > out[c.ab]!.value) out[c.ab] = { ability: c.ab, value, card: c.name };
  }
  return out;
}
const pv = (p: Powers, a: AbilityId) => p[a]?.value ?? 0;

// ---------- Monedas, sobres y avisos ----------

async function coins(userId: string, amount: number, ref: string, note: string) {
  if (amount <= 0) return;
  await db.prepare("INSERT INTO coin_ledger (user_id, amount, kind, ref, note) VALUES (?, ?, 'mundo', ?, ?) ON CONFLICT DO NOTHING").run(userId, amount, ref, note.slice(0, 120));
}

export async function givePack(userId: string, source: string, ref: string) {
  await db.prepare("INSERT INTO vm_packs (id, user_id, source, ref) VALUES (?, ?, ?, ?) ON CONFLICT DO NOTHING").run(uid(), userId, source, ref);
}

/**
 * Aviso en la portada del juego. Como mucho 5 al día por persona (8).
 * Los que piden hacer algo a tiempo (te atacan, se acaba el plazo, un país a punto de caer) salen siempre; y los de conquistas
 * del equipo llevan su propia cuenta, para no dejar sin sitio a los tuyos.
 */
const URGENT = /^(def|late|sos):/;
const TEAM_NEWS = /^(win|lost):/;
async function notice(userId: string | null | undefined, code: string, emoji: string, title: string, text = "", href = "/juego") {
  if (!userId) return;
  if (!URGENT.test(code)) {
    const own = TEAM_NEWS.test(code) ? "(code LIKE 'vm:win:%' OR code LIKE 'vm:lost:%')" : "code LIKE 'vm:%' AND code NOT LIKE 'vm:win:%' AND code NOT LIKE 'vm:lost:%' AND code NOT LIKE 'vm:def:%' AND code NOT LIKE 'vm:late:%' AND code NOT LIKE 'vm:sos:%'";
    const today = (await db.prepare(`SELECT COUNT(*) AS n FROM game_notices WHERE user_id = ? AND ${own} AND created_at >= datetime('now', '-1 day')`).get(userId) as { n: number }).n;
    if (today >= MAX_NOTICES_PER_DAY) return;
  }
  await db.prepare("INSERT INTO game_notices (user_id, code, emoji, title, text, href) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT DO NOTHING").run(
        userId,
        `vm:${code}`.slice(0, 120),
        emoji,
        title.slice(0, 120),
        text.slice(0, 300),
        href,
      );
}
async function noticeTeam(team: string, code: string, emoji: string, title: string, text = "", href = "/juego", except?: string | null) {
  for (const m of await db.prepare("SELECT user_id FROM vm_members WHERE team = ?").all(team) as { user_id: string }[])
    if (m.user_id !== except) await notice(m.user_id, `${code}:${m.user_id}`, emoji, title, text, href);
}

// ---------- Lo que se abre poco a poco (9.1) ----------

export type UnlockState = Record<UnlockId, boolean>;

export async function unlocksOf(user: Who): Promise<UnlockState> {
  const all = Object.keys(UNLOCKS) as UnlockId[];
  if (user.role === "admin") return Object.fromEntries(all.map((k) => [k, true])) as UnlockState;
  // Todo a la vez: lo abierto, si está en el juego, sus personajes y el camino
  const [haveRows, m, cardsRow, steps] = await Promise.all([
    db.prepare("SELECT code FROM vm_unlocks WHERE user_id = ?").all(user.id) as Promise<{ code: string }[]>,
    db.prepare("SELECT joined_at FROM vm_members WHERE user_id = ?").get(user.id) as Promise<{ joined_at: string } | undefined>,
    db.prepare("SELECT COUNT(*) AS n FROM user_cards WHERE user_id = ?").get(user.id) as Promise<{ n: number }>,
    pathOf(user),
  ]);
  const have = new Set(haveRows.map((r) => r.code));
  if (!m) return Object.fromEntries(all.map((k) => [k, false])) as UnlockState;
  const cards = cardsRow.n;
  // Todo sale del camino del juego (se abre aprendiendo); los personajes, además, necesitan tener alguno
  const path = new Map(steps.map((x) => [x.id, x.state === "open"]));
  const now: Record<UnlockId, boolean> = {
    libres: true,
    racha: !!path.get("racha"),
    tienda: !!path.get("tienda"),
    retos: !!path.get("retos"),
    personajes: !!path.get("personajes") && cards > 0,
    social: !!path.get("social"),
    hoy: !!path.get("hoy"),
    logros: !!path.get("logros"),
  };
  const add = db.prepare("INSERT INTO vm_unlocks (user_id, code) VALUES (?, ?) ON CONFLICT DO NOTHING");
  await Promise.all(all.filter((k) => now[k] && !have.has(k)).map((k) => add.run(user.id, k)));
  // Lo que se abre no se vuelve a cerrar nunca
  return Object.fromEntries(all.map((k) => [k, now[k] || have.has(k)])) as UnlockState;
}

/** Lo que se acaba de abrir y aún no ha visto (una pantalla con una frase por cada cosa). */
export async function newUnlocks(user: Who) {
  if (user.role === "admin") return [];
  await unlocksOf(user);
  let codes = (await db.prepare("SELECT code FROM vm_unlocks WHERE user_id = ? AND seen_at IS NULL ORDER BY at").all(user.id) as { code: string }[])
    .map((r) => r.code as UnlockId)
    .filter((c) => c in UNLOCKS);
  // El primer día, una sola pantalla: la bienvenida. La racha no necesita la suya (se ve sola en el 🔥).
  if (codes.includes("libres") && codes.includes("racha")) {
    await db.prepare("UPDATE vm_unlocks SET seen_at = datetime('now') WHERE user_id = ? AND code = 'racha'").run(user.id);
    codes = codes.filter((c) => c !== "racha");
  }
  return codes.map((c) => ({ code: c, ...UNLOCKS[c] }));
}

/** Para lo que también existe fuera del juego (cofre, misiones): solo se frena a quien juega y aún no lo tiene abierto. */
export async function requireUnlockIfPlaying(user: Who, k: UnlockId) {
  const u = await unlocksOf(user);
  if (u.libres && !u[k]) throw new UserError("Eso aún no se ha abierto. Sigue jugando y se abrirá solo.");
}

export async function requireUnlock(user: Who, k: UnlockId) {
  if (!(await unlocksOf(user))[k]) throw new UserError("Eso aún no se ha abierto. Sigue jugando y se abrirá solo.");
}

// ---------- Banco de preguntas ----------

export type GameQuestion = { id: string; question: string; options: string[]; correct: number; explanation: string; lesson_id: string };

async function questionById(id: string): Promise<GameQuestion | null> {
  const q = await db.prepare("SELECT id, question, options, correct, explanation, lesson_id FROM game_questions WHERE id = ?").get(id) as
    | (Omit<GameQuestion, "options"> & { options: string })
    | undefined;
  if (!q) return null;
  try {
    const options = JSON.parse(q.options) as unknown;
    if (!Array.isArray(options) || options.length < 2) return null;
    return { ...q, options: options.map(String) };
  } catch {
    return null;
  }
}

/** Si una pregunta de la partida ya no existe (o está rota), pone otra aprobada en su lugar. */
async function replaceQuestion(attackId: string, side: "a" | "d", idx: number, ids: string[]): Promise<GameQuestion | null> {
  const used = new Set(ids);
  const pool = (await db.prepare("SELECT id FROM game_questions WHERE status = 'aprobada'").all() as { id: string }[]).filter((r) => !used.has(r.id));
  for (let tries = 0; tries < 5 && pool.length; tries++) {
    const [pick] = pool.splice(randomInt(pool.length), 1);
    const q = await questionById(pick.id);
    if (!q) continue;
    ids[idx] = q.id;
    await db.prepare("UPDATE vm_attacks SET questions = ? WHERE id = ?").run(JSON.stringify(ids), attackId);
    await db.prepare("UPDATE vm_answers SET question_id = ? WHERE attack_id = ? AND side = ? AND idx = ?").run(q.id, attackId, side, idx);
    return q;
  }
  return null;
}

export async function approvedCount() {
  return (await db.prepare("SELECT COUNT(*) AS n FROM game_questions WHERE status = 'aprobada'").get() as { n: number }).n;
}

/**
 * Preguntas para un ataque: salen de lo que has aprendido.
 * Casi todas, de lecciones que ya has hecho; una, de la siguiente lección de un curso que llevas (para que te pique la curiosidad).
 * Si aún has hecho pocas lecciones, el resto sale de la primera lección de cada curso (las más fáciles de empezar).
 * Dentro de cada grupo, primero las que no ha visto en 30 días.
 */
async function pickQuestions(userId: string, n: number): Promise<string[]> {
  const rows = await db
      .prepare(
        `SELECT q.id, q.lesson_id, l.course_id, m.position AS mp, l.position AS lp,
              EXISTS (SELECT 1 FROM lesson_progress p WHERE p.user_id = ? AND p.lesson_id = q.lesson_id) AS done,
              (SELECT MAX(a.shown_at) FROM vm_answers a WHERE a.question_id = q.id AND a.user_id = ?) AS seen
       FROM game_questions q JOIN lessons l ON l.id = q.lesson_id JOIN modules m ON m.id = l.module_id
       WHERE q.status = 'aprobada'`,
      )
      .all(userId, userId) as { id: string; lesson_id: string; course_id: string; mp: number; lp: number; done: number; seen: number | null }[];
  if (rows.length < n) throw new UserError("Aún no hay bastantes preguntas para jugar. Vuelve pronto.");
  const cut = Date.now() - 30 * 864e5;
  const shuffle = <T,>(a: T[]) => {
    for (let i = a.length - 1; i > 0; i--) {
      const j = randomInt(i + 1);
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  /** Las no vistas hace poco, al azar; detrás, las vistas (las más antiguas primero). */
  const order = (list: typeof rows) => [
    ...shuffle(list.filter((r) => !r.seen || r.seen < cut)),
    ...list.filter((r) => r.seen && r.seen >= cut).sort((x, y) => (x.seen ?? 0) - (y.seen ?? 0)),
  ];
  const before = (x: (typeof rows)[number], y: (typeof rows)[number]) => x.mp - y.mp || x.lp - y.lp;
  /** La primera lección (con preguntas) que cumple la condición, en cada curso. */
  const firstLessons = (list: typeof rows) => {
    const best = new Map<string, (typeof rows)[number]>();
    for (const r of list) {
      const cur = best.get(r.course_id);
      if (!cur || before(r, cur) < 0) best.set(r.course_id, r);
    }
    return new Set([...best.values()].map((r) => r.lesson_id));
  };
  const learned = rows.filter((r) => r.done);
  const started = new Set(learned.map((r) => r.course_id));
  const nextIds = firstLessons(rows.filter((r) => !r.done && started.has(r.course_id)));
  const introIds = firstLessons(rows.filter((r) => !r.done));
  const next = rows.filter((r) => nextIds.has(r.lesson_id));
  const intro = rows.filter((r) => introIds.has(r.lesson_id) && !nextIds.has(r.lesson_id));

  const out: string[] = [];
  const take = (list: typeof rows, k: number) => {
    for (const r of order(list)) {
      if (out.length >= n || k <= 0) break;
      if (out.includes(r.id)) continue;
      out.push(r.id);
      k--;
    }
  };
  take(learned, n - 1); // lo que ya sabes
  take(next.length ? next : intro, 1); // una de la siguiente lección
  take(next, n);
  take(intro, n);
  take(learned, n);
  take(rows, n); // si aún faltan, cualquiera
  return shuffle(out.slice(0, n));
}

// ---------- El mapa ----------

/** Cuánta gente juega: alumnos (no administradores) que han jugado en los últimos 7 días. Se recalcula cada 10 minutos. */
let scaleCache = { at: 0, v: 1 };
export async function activePlayers() {
  return (
    await db
            .prepare("SELECT COUNT(DISTINCT a.user_id) AS n FROM vm_attacks a JOIN users u ON u.id = a.user_id WHERE u.role <> 'admin' AND a.created_at >= datetime('now', '-7 days')")
            .get() as { n: number }
  ).n;
}
/** Lo que se multiplica la defensa de todos los países según cuánta gente juega (vm-rules, worldScale). */
export async function scaleNow() {
  if (Date.now() - scaleCache.at > 10 * 60e3) scaleCache = { at: Date.now(), v: worldScale(await activePlayers()) };
  return scaleCache.v;
}

type Owner = { country: string; team: TeamId; defense: number | null; since: string; shield: number };

export async function owners(): Promise<Map<string, Owner>> {
  return new Map((await db.prepare("SELECT country, team, defense, since, COALESCE((shield_until > datetime('now'))::int, 0) AS shield FROM vm_countries").all() as Owner[]).map((r) => [r.country, r]));
}
async function progressOf(team: TeamId): Promise<Map<string, number>> {
  return new Map(
    (await db.prepare("SELECT country, points FROM vm_progress WHERE team = ? AND points > 0").all(team) as { country: string; points: number }[]).map((r) => [r.country, r.points]),
  );
}

export type MapCountry = { id: string; owner: TeamId | null; capital: boolean; defense: number; max: number; progress: number; shield?: boolean };

/** Lo que necesita la pantalla del mapa, visto por un equipo (o por un administrador, sin equipo). */
export async function mapView(team: TeamId | null) {
  const [own, sc, prog] = await Promise.all([owners(), scaleNow(), team ? progressOf(team) : new Map<string, number>()]);
  const countries: MapCountry[] = WORLD.map((c) => {
    const o = own.get(c.id);
    return {
      id: c.id,
      owner: o?.team ?? null,
      capital: CAPITALS.has(c.id),
      defense: o ? Math.min(o.defense ?? 0, maxDef(c.id, c.t, sc)) : 0,
      max: maxDef(c.id, c.t, sc),
      shield: !!o?.shield,
      // Si ahora pide menos victorias (hay menos gente), la siguiente victoria lo conquista
      progress: o ? 0 : Math.min(prog.get(c.id) ?? 0, maxDef(c.id, c.t, sc) - 1),
    };
  });
  const teams = TEAM_IDS.map((t) => ({ id: t, countries: countries.filter((c) => c.owner === t).length }));
  return { countries, teams };
}

/** «A punto de caer»: los 3 países donde tu equipo está más cerca de ganar (3.4). */
export function almostThere(team: TeamId, countries: MapCountry[]) {
  const list = countries
    .filter((c) => !c.capital && c.owner !== team && (c.owner ? true : c.progress > 0))
    .map((c) => {
      const done = c.owner ? c.max - c.defense : c.progress;
      return { id: c.id, name: countryName(c.id), owner: c.owner, done, max: c.max, ratio: done / c.max };
    })
    .filter((c) => c.done > 0)
    .sort((a, b) => b.ratio - a.ratio || a.max - a.done - (b.max - b.done));
  return list.slice(0, 3);
}

/** Vista: los países enemigos más débiles (habilidad Vista). */
export function weakest(team: TeamId, n: number, countries: MapCountry[]) {
  return countries
    .filter((c) => c.owner && c.owner !== team && !c.capital)
    .sort((a, b) => a.defense - b.defense || b.max - a.max)
    .slice(0, n)
    .map((c) => ({ id: c.id, name: countryName(c.id), owner: c.owner!, defense: c.defense, max: c.max }));
}

export async function worldNews(limit = 8) {
  return await db
      .prepare(`SELECT l.kind, l.country, l.team, l.from_team, l.at, u.name AS user_name FROM vm_log l LEFT JOIN users u ON u.id = l.user_id ORDER BY l.id DESC LIMIT ?`)
      .all(limit) as { kind: string; country: string; team: TeamId; from_team: TeamId | null; at: string; user_name: string | null }[];
}

// ---------- Defensa con lecciones (3.3) ----------

/** Al completar una lección por primera vez: +1 de defensa (o lo que dé Estudio) al país más débil de su equipo. */
export async function onLessonDone(userId: string, lessonId: string) {
  const team = await teamOf(userId);
  if (!team) return;
  // Si ya cobró una copia de esta lección (está en dos cursos), no cuenta otra vez
  const copies = await copiesOf(lessonId);
  if (copies.length) {
    const ids = [lessonId, ...copies.map((c) => c.id)];
    if (await db.prepare(`SELECT 1 FROM vm_lesson_credit WHERE user_id = ? AND lesson_id IN (${ids.map(() => "?").join(", ")}) LIMIT 1`).get(userId, ...ids)) return;
  }
  const first = await db.prepare("INSERT INTO vm_lesson_credit (user_id, lesson_id) VALUES (?, ?) ON CONFLICT DO NOTHING").run(userId, lessonId);
  if (!first.changes) return;
  // La primera lección del día da monedas (antes, un sobre: salían demasiados personajes)
  await coins(userId, DAILY_LESSON_COINS, `leccion:${dayKey()}`, "Tu primera lección del día");
  // Semana activa: lecciones en 3 días distintos de esta semana → un sobre (los Paúntos los cuenta el pasaporte)
  const wk = (await db
    .prepare("SELECT to_char(date_trunc('week', now() AT TIME ZONE 'UTC'), 'YYYY-MM-DD') AS w, COUNT(DISTINCT substr(completed_at, 1, 10)) AS n FROM lesson_progress WHERE user_id = ? AND completed_at::timestamp >= date_trunc('week', now() AT TIME ZONE 'UTC')")
    .get(userId)) as { w: string; n: number };
  if (Number(wk.n) >= ACTIVE_WEEK_DAYS) {
    const got = await db.prepare("INSERT INTO vm_packs (id, user_id, source, ref) VALUES (?, ?, 'semana', ?) ON CONFLICT DO NOTHING").run(uid(), userId, wk.w);
    if (Number(got.changes)) await notice(userId, `semana:${wk.w}`, "🗓️", "¡Semana activa!", `Has aprendido ${ACTIVE_WEEK_DAYS} días esta semana: +${XP.week} Paúntos y un sobre.`, "/juego/tienda");
  }
  // Cada lección suma 1 de defensa; Estudio suma eso además (antes Estudio 1 no hacía nada)
  let left = 1 + pv(await powersOf(userId), "estudio");
  const scale = await scaleNow();
  while (left > 0) {
    const mine = (await db.prepare("SELECT country, defense FROM vm_countries WHERE team = ? AND defense IS NOT NULL").all(team) as { country: string; defense: number }[])
      .map((r) => ({ ...r, max: maxDef(r.country, BY_ID.get(r.country)?.t ?? 1, scale), tier: BY_ID.get(r.country)?.t ?? 1 }))
      .filter((r) => r.defense < r.max)
      .sort((a, b) => a.defense - b.defense || b.tier - a.tier);
    if (!mine.length) return;
    await db.prepare("UPDATE vm_countries SET defense = defense + 1 WHERE country = ? AND defense < ?").run(mine[0].country, mine[0].max);
    left--;
  }
}

// ---------- Tareas del día (10): se hacen en cuanto alguien entra ----------

/**
 * Cierra los retos caducados y aplica el desgaste de cada noche. Es seguro llamarlo muchas veces.
 * Con `minGapMs` (la portada del juego) no se repite si esta copia de la web ya lo hizo hace menos de eso:
 * con mucha gente entrando, no hace falta mirarlo en cada visita. Retos y acciones lo hacen siempre.
 */
let lastTick = 0;
export async function vmTick(minGapMs = 0) {
  if (minGapMs && Date.now() - lastTick < minGapMs) return;
  lastTick = Date.now();
  // Se llama en cada visita: si algo falla aquí, se apunta y la página sigue funcionando
  try {
    await tick();
  } catch (e) {
    console.error("[vm] tick", e);
  }
}

async function tick() {
  const now = Date.now();
  const lateSql = "SELECT id, defender_id, defender_team, country FROM vm_attacks WHERE status = 'esperando' AND def_by IS NULL AND deadline <= ?";
  type Late = { id: string; defender_id: string | null; defender_team: string; country: string };
  // Todo lo que hay que mirar, a la vez (cada viaje a la base de datos son ~20 ms). Las lecturas de la semana, el mes
  // y el desgaste se quedan en la memoria de la petición: settlePeriods y el desgaste las reutilizan sin volver a preguntar.
  const [due, dueNoOne, lateFirst] = await Promise.all([
    // Retos sin respuesta a tiempo: gana el atacante. Si el defensor ya está respondiendo, le damos el tiempo de sus preguntas.
    db
      .prepare("SELECT id FROM vm_attacks WHERE status = 'esperando' AND deadline <= ?")
      .all(sql(now - (QUESTIONS * (QUESTION_MS + MAX_EXTRA_MS + GRACE_MS) + 60_000))) as Promise<{ id: string }[]>,
    db.prepare("SELECT id FROM vm_attacks WHERE status = 'esperando' AND deadline <= ? AND def_by IS NULL").all(sql(now)) as Promise<{ id: string }[]>,
    db.prepare(lateSql).all(sql(now + RESCUE_HOURS * 36e5)) as Promise<Late[]>,
    db.prepare("SELECT value FROM vm_meta WHERE key = ?").get("week"),
    db.prepare("SELECT value FROM vm_meta WHERE key = 'decay_day'").get(),
  ]);
  for (const r of [...dueNoOne, ...due]) {
    try {
      await tx(() => finishReto(r.id, true), "atk:" + r.id, "vm");
    } catch (e) {
      console.error("[vm] cerrar reto", r.id, e);
    }
  }
  // Avisos de las 6 últimas horas (si se ha cerrado algún reto, se vuelve a mirar para no avisar de uno cerrado)
  const late = dueNoOne.length || due.length ? ((await db.prepare(lateSql).all(sql(now + RESCUE_HOURS * 36e5))) as Late[]) : lateFirst;
  for (const r of late) {
    // Una sola vez por reto (si no, se repasaría a todo el equipo en cada visita)
    if (!(await db.prepare("INSERT INTO vm_meta (key, value) VALUES (?, '1') ON CONFLICT DO NOTHING").run(`sos:${r.id}`)).changes) continue;
    await notice(r.defender_id, `late:${r.id}`, "⏰", `Te quedan menos de 6 h para defender ${countryName(r.country)}`, "", `/juego/defender/${r.id}`);
    await noticeTeam(r.defender_team, `sos:${r.id}`, "🆘", `${countryName(r.country)} está a punto de caer: defiéndelo tú`, "", `/juego/defender/${r.id}`, r.defender_id);
  }
  await settlePeriods();
  // Desgaste: una vez por día
  const today = dayKey();
  const last = (await db.prepare("SELECT value FROM vm_meta WHERE key = 'decay_day'").get() as { value: string } | undefined)?.value;
  if (last === today) return;
  await tx(async () => {
        const again = (await db.prepare("SELECT value FROM vm_meta WHERE key = 'decay_day'").get() as { value: string } | undefined)?.value;
        if (again === today) return;
        await db.prepare("INSERT INTO vm_meta (key, value) VALUES ('decay_day', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").run(today);
        if (!last) return; // el primer día no hay desgaste
        const nights = Math.min(7, Math.max(1, Math.round((Date.parse(today) - Date.parse(last)) / 864e5)));
        for (const t of TEAM_IDS) {
          const lessons = (
            await db
                        .prepare(
                          `SELECT COUNT(*) AS n FROM lesson_progress p JOIN vm_members m ON m.user_id = p.user_id
             WHERE m.team = ? AND p.completed_at >= datetime('now', ?)`,
                        )
                        .get(t, `-${DECAY_AFTER_DAYS} days`) as { n: number }
          ).n;
          if (lessons > 0) continue;
          await db.prepare("UPDATE vm_countries SET defense = GREATEST(1, defense - ?) WHERE team = ? AND defense IS NOT NULL").run(nights, t);
        }
      }, "vm");
}

/**
 * Para avisar del desgaste en el mapa: días desde la última lección de alguien del equipo
 * (null si el equipo no tiene países, porque entonces no hay nada que perder).
 */
export async function teamQuietDays(team: TeamId): Promise<number | null> {
  const [has, r] = await Promise.all([
    db.prepare("SELECT 1 FROM vm_countries WHERE team = ? AND defense IS NOT NULL LIMIT 1").get(team),
    db
      .prepare(`SELECT MAX(p.completed_at) AS last FROM lesson_progress p JOIN vm_members m ON m.user_id = p.user_id WHERE m.team = ?`)
      .get(team) as Promise<{ last: string | null }>,
  ]);
  if (!has) return null;
  if (!r.last) return DECAY_AFTER_DAYS;
  return Math.floor((Date.now() - Date.parse(r.last.replace(" ", "T") + "Z")) / 864e5);
}

// ---------- Continentes, lunes y meses (3.5 y 10) ----------

/** Equipo que controla cada continente: más de la mitad de sus países (sin contar capitales). */
export async function continentControl(countries?: MapCountry[]) {
  const list = countries ?? (await mapView(null)).countries;
  const out: { id: string; total: number; need: number; team: TeamId | null; count: number }[] = [];
  for (const cont of ["AF", "EU", "AS", "NA", "OC", "SA"]) {
    const inC = list.filter((c) => BY_ID.get(c.id)?.c === cont && !c.capital);
    const need = Math.floor(inC.length / 2) + 1;
    let best: TeamId | null = null;
    let count = 0;
    for (const t of TEAM_IDS) {
      const n = inC.filter((c) => c.owner === t).length;
      if (n > count) {
        count = n;
        best = t;
      }
    }
    out.push({ id: cont, total: inC.length, need, team: count >= need ? best : null, count });
  }
  return out;
}

export const mondayOf = (day: string) => {
  const d = new Date(day + "T12:00:00Z");
  const wd = (d.getUTCDay() + 6) % 7;
  return new Date(d.getTime() - wd * 864e5).toISOString().slice(0, 10);
};

/** Lo de cada lunes (sobre de continente) y el fin de cada temporada. Una sola vez por periodo. */
async function settlePeriods() {
  const today = dayKey();
  const week = mondayOf(today);
  const meta = async (k: string) => (await db.prepare("SELECT value FROM vm_meta WHERE key = ?").get(k) as { value: string } | undefined)?.value;
  const setMeta = (k: string, v: string) => db.prepare("INSERT INTO vm_meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").run(k, v);
  if (await meta("week") !== week) {
    await tx(async () => {
            if (await meta("week") === week) return;
            const first = !await meta("week");
            await setMeta("week", week);
            if (first) return;
            // Un sobre (uno solo, aunque sean varios continentes) para quien ha jugado la semana pasada en un equipo que controla alguno
            const prev = new Date(Date.parse(week) - 7 * 864e5).toISOString().slice(0, 10);
            const teams = new Set((await continentControl()).map((c) => c.team).filter((t): t is TeamId => !!t));
            for (const t of teams) {
              const players = await db
                        .prepare("SELECT DISTINCT a.user_id FROM vm_attacks a JOIN vm_members m ON m.user_id = a.user_id WHERE m.team = ? AND a.day >= ? AND a.day < ?")
                        .all(t, prev, week) as { user_id: string }[];
              for (const p of players) await givePack(p.user_id, "continente", week);
            }
          }, "vm");
  }
  // Fin de temporada del mapa (cada 13 semanas): una sola vez
  const season = String(seasonOf(today));
  if (await meta("season") !== season) {
    await tx(async () => {
      if (await meta("season") === season) return;
      const last = await meta("season");
      await setMeta("season", season);
      if (last && Number(last) > 0) await closeSeason(Number(last));
      // Fin de la pretemporada: lo conquistado para practicar no cuenta, el mapa empieza de cero
      else if (last === "0" && Number(season) > 0) {
        await db.prepare("DELETE FROM vm_countries").run();
        await db.prepare("DELETE FROM vm_progress").run();
      }
    }, "vm");
  }
}

/** El ranking de equipos de una temporada: países que tiene al final (si empatan, los que más ha conquistado en la temporada). */
export async function seasonStandings(n: number) {
  const { from, to } = seasonRange(n);
  // Dos consultas a la vez (antes, dos por equipo una detrás de otra)
  const [have, won] = (await Promise.all([
    db.prepare("SELECT team, COUNT(*) AS n FROM vm_countries GROUP BY team").all(),
    db.prepare("SELECT team, COUNT(*) AS n FROM vm_log WHERE kind IN ('conquista', 'robo') AND at >= ? AND at < ? GROUP BY team").all(dayStart(from), dayStart(to)),
  ])) as { team: string; n: number }[][];
  const count = (list: { team: string; n: number }[], t: TeamId) => Number(list.find((r) => r.team === t)?.n ?? 0);
  const rows = TEAM_IDS.map((t) => ({ team: t, countries: count(have, t), conquered: count(won, t) }));
  return rows.sort((a, b) => b.countries - a.countries || b.conquered - a.conquered);
}

/** Los mejores de la temporada en cada premio individual (de toda la escuela). */
export async function seasonLeaders(n: number) {
  const { from, to } = seasonRange(n);
  const q: Record<string, string> = {
    conquista: "SELECT user_id, COUNT(*) AS n FROM vm_log WHERE kind IN ('conquista', 'robo') AND user_id IS NOT NULL AND at >= ? AND at < ? GROUP BY user_id ORDER BY n DESC, MIN(at) LIMIT 1",
    defensa: "SELECT user_id, COUNT(*) AS n FROM vm_log WHERE kind = 'defensa' AND user_id IS NOT NULL AND at >= ? AND at < ? GROUP BY user_id ORDER BY n DESC, MIN(at) LIMIT 1",
    lecciones:
      "SELECT p.user_id, COUNT(*) AS n FROM lesson_progress p JOIN vm_members m ON m.user_id = p.user_id WHERE p.completed_at >= ? AND p.completed_at < ? GROUP BY p.user_id ORDER BY n DESC, MIN(p.completed_at) LIMIT 1",
  };
  const out: { id: (typeof SEASON_AWARDS)[number]["id"]; user_id: string; name: string; n: number }[] = [];
  // Todos los premios a la vez (antes, uno detrás de otro)
  const found = await Promise.all(
    SEASON_AWARDS.map(async (a) => {
      const r = (await db.prepare(q[a.id]).get(dayStart(from), dayStart(to))) as { user_id: string; n: number } | undefined;
      if (!r || Number(r.n) <= 0) return null;
      const u = (await db.prepare("SELECT name FROM users WHERE id = ?").get(r.user_id)) as { name: string } | undefined;
      return { id: a.id, user_id: r.user_id, name: u?.name ?? "", n: Number(r.n) };
    }),
  );
  for (const f of found) if (f) out.push(f);
  return out;
}

/** Gran final de la temporada n: premios, exclusivos, 🏆, reinicio del mapa y equipos igualados. */
async function closeSeason(n: number) {
  const { from, to } = seasonRange(n);
  const ref = `temporada:${n}`;
  const notice = (userId: string, code: string, emoji: string, title: string, text: string) =>
    db.prepare("INSERT INTO game_notices (user_id, code, emoji, title, text, href) VALUES (?, ?, ?, ?, ?, '/juego/temporada') ON CONFLICT DO NOTHING").run(userId, code, emoji, title, text);
  const money = (userId: string, amount: number, r: string, note: string) =>
    db.prepare("INSERT INTO coin_ledger (user_id, amount, kind, ref, note) VALUES (?, ?, 'season_final', ?, ?) ON CONFLICT DO NOTHING").run(userId, amount, r, note.slice(0, 120));

  // 1. Puestos de los equipos y premio para cada uno que ha jugado la temporada en ese equipo
  const standings = await seasonStandings(n);
  const champion = standings[0]?.countries > 0 ? standings[0].team : null;
  for (const [i, s] of standings.entries()) {
    const prize = SEASON_PRIZES[Math.min(i, SEASON_PRIZES.length - 1)];
    const players = (await db
      .prepare("SELECT DISTINCT a.user_id FROM vm_attacks a JOIN vm_members m ON m.user_id = a.user_id WHERE m.team = ? AND a.day >= ? AND a.day < ? AND a.user_id IS NOT NULL")
      .all(s.team, from, to)) as { user_id: string }[];
    for (const p of players) {
      for (let k = 1; k <= prize.gold; k++) await givePack(p.user_id, "oro", `${ref}:g${k}`);
      for (let k = 1; k <= prize.packs; k++) await givePack(p.user_id, "temporada", `${ref}:p${k}`);
      if (prize.coins) await money(p.user_id, prize.coins, `${ref}:puesto`, `Temporada ${n}: ${i + 1}.º puesto`);
      await notice(p.user_id, `${ref}:puesto`, i === 0 ? "🏆" : "🏁", i === 0 ? `¡Tu equipo ha ganado la Temporada ${n}!` : `Fin de la Temporada ${n}: ${i + 1}.º puesto`, `Te llevas ${prize.label}.`);
    }
  }

  // 2. 🏆 junto al nombre: se lo quitamos a los campeones de la temporada anterior (les devolvemos su insignia) y se lo damos a los nuevos
  const prev = (await db.prepare("SELECT user_id, prev_badge FROM vm_season_awards WHERE season = ? AND award = 'campeon'").all(n - 1)) as { user_id: string; prev_badge: string | null }[];
  for (const p of prev) await db.prepare("UPDATE users SET badge = ? WHERE id = ? AND badge = 'campeon'").run(p.prev_badge, p.user_id);
  if (champion) {
    const winners = (await db
      .prepare("SELECT DISTINCT a.user_id, u.badge FROM vm_attacks a JOIN vm_members m ON m.user_id = a.user_id JOIN users u ON u.id = a.user_id WHERE m.team = ? AND a.day >= ? AND a.day < ?")
      .all(champion, from, to)) as { user_id: string; badge: string | null }[];
    for (const w of winners) {
      await db.prepare("INSERT INTO vm_season_awards (season, user_id, award, prev_badge) VALUES (?, ?, 'campeon', ?) ON CONFLICT DO NOTHING").run(n, w.user_id, w.badge === "campeon" ? null : w.badge);
      await db.prepare("UPDATE users SET badge = 'campeon' WHERE id = ?").run(w.user_id);
    }
  }

  // 3. Premios individuales: un personaje exclusivo (o 2 sobres dorados si ya lo tiene)
  for (const l of await seasonLeaders(n)) {
    const a = SEASON_AWARDS.find((x) => x.id === l.id)!;
    await db.prepare("INSERT INTO vm_season_awards (season, user_id, award, value) VALUES (?, ?, ?, ?) ON CONFLICT DO NOTHING").run(n, l.user_id, a.id, l.n);
    const has = await db.prepare("SELECT 1 FROM user_cards WHERE user_id = ? AND card_id = ?").get(l.user_id, a.char);
    if (has) for (let k = 1; k <= SEASON_AWARD_REPEAT.gold; k++) await givePack(l.user_id, "oro", `${ref}:${a.id}:${k}`);
    else await db.prepare("INSERT INTO user_cards (id, user_id, card_id) VALUES (?, ?, ?) ON CONFLICT DO NOTHING").run(uid(), l.user_id, a.char);
    const who = GAME_CHAR[a.char]?.name ?? "un personaje exclusivo";
    await notice(l.user_id, `${ref}:${a.id}`, a.emoji, `¡Premio «${a.name}» de la Temporada ${n}!`, has ? `Ya tenías a ${who}: te llevas ${SEASON_AWARD_REPEAT.label}.` : `Has sido ${a.what} de toda la escuela. Te llevas a ${who}, un personaje exclusivo que no sale en sobres.`);
  }
  await db.prepare("INSERT INTO vm_meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").run(`temporada:${n}`, JSON.stringify({ standings, champion }));

  // 4. El mapa vuelve a empezar
  await db.prepare("DELETE FROM vm_countries").run();
  await db.prepare("DELETE FROM vm_progress").run();

  // 5. Equipos igualados: de los jugadores activos, el último en llegar al equipo con más pasa al que tiene menos
  const active = (await db
    .prepare(`SELECT m.user_id, m.team, m.joined_at FROM vm_members m WHERE EXISTS (SELECT 1 FROM vm_attacks a WHERE a.user_id = m.user_id AND a.day >= ?)`)
    .all(new Date(Date.parse(to) - ACTIVE_DAYS * 864e5).toISOString().slice(0, 10))) as { user_id: string; team: TeamId; joined_at: string }[];
  const by = new Map(TEAM_IDS.map((t) => [t, active.filter((x) => x.team === t).sort((a, b) => a.joined_at.localeCompare(b.joined_at))]));
  for (let guard = 0; guard < 100; guard++) {
    const sorted = [...by.entries()].sort((a, b) => b[1].length - a[1].length);
    const [big, small] = [sorted[0], sorted[sorted.length - 1]];
    if (big[1].length - small[1].length <= 1) break;
    const moved = big[1].pop()!;
    small[1].push(moved);
    await db.prepare("UPDATE vm_members SET team = ? WHERE user_id = ?").run(small[0], moved.user_id);
    await notice(moved.user_id, `${ref}:equipo`, TEAMS[small[0]].emoji, `Temporada ${n + 1}: cambias al equipo ${TEAMS[small[0]].name}`, "Para que los equipos estén igualados en la nueva temporada. Tus personajes, tu pasaporte y tu colección se quedan contigo.");
  }
}

/** La hoja para el directo del lunes: lo de la semana pasada (10). */
export async function mondaySheet() {
  const week = mondayOf(dayKey());
  const prev = new Date(Date.parse(week) - 7 * 864e5).toISOString().slice(0, 10);
  const won = (await db
    .prepare("SELECT team, COUNT(*) AS n FROM vm_log WHERE kind IN ('conquista', 'robo') AND at >= ? AND at < ? GROUP BY team")
    .all(dayStart(prev), dayStart(week))) as { team: string; n: number }[];
  const teams = TEAM_IDS.map((t) => ({ team: t, conquered: Number(won.find((r) => r.team === t)?.n ?? 0) }));
  teams.sort((a, b) => b.conquered - a.conquered);
  const top = await db
      .prepare(
        `SELECT u.name, COUNT(*) AS n FROM vm_attacks a JOIN users u ON u.id = a.user_id WHERE a.won = 1 AND a.kind <> 'guiado' AND a.day >= ? AND a.day < ?
       GROUP BY a.user_id, u.name ORDER BY n DESC LIMIT 3`,
      )
      .all(prev, week) as { name: string; n: number }[];
  const gifter = await db
      .prepare("SELECT u.name, COUNT(*) AS n FROM vm_gifts g JOIN users u ON u.id = g.from_id WHERE g.day >= ? AND g.day < ? GROUP BY g.from_id, u.name ORDER BY n DESC LIMIT 1")
      .get(prev, week) as { name: string; n: number } | undefined;
  return { from: prev, to: week, teams, top, gifter: gifter ?? null };
}

// ---------- Ataques ----------

export async function attacksToday(userId: string) {
  return (await db.prepare("SELECT COUNT(*) AS n FROM vm_attacks WHERE user_id = ? AND day = ? AND kind <> 'guiado'").get(userId, dayKey()) as { n: number }).n;
}
/** Ataques de más de hoy: comprados en la tienda y ganados con Contraataque. */
export async function extraToday(userId: string) {
  const r = await db.prepare("SELECT bought, won FROM vm_extra WHERE user_id = ? AND day = ?").get(userId, dayKey()) as { bought: number; won: number } | undefined;
  return { bought: r?.bought ?? 0, won: r?.won ?? 0 };
}
export async function addExtra(userId: string, col: "bought" | "won", n: number) {
  await db.prepare(`INSERT INTO vm_extra (user_id, day, ${col}) VALUES (?, ?, ?) ON CONFLICT(user_id, day) DO UPDATE SET ${col} = vm_extra.${col} + excluded.${col}`).run(userId, dayKey(), n);
}
export const attacksPerDay = async (userId: string) => {
  const [x, p] = await Promise.all([extraToday(userId), powersOf(userId)]);
  return ATTACKS_PER_DAY + pv(p, "extra") + x.bought + x.won;
};
/** Hasta cuándo tiene escudo un país (o null). */
export async function shieldOf(country: string): Promise<string | null> {
  const r = await db.prepare("SELECT shield_until FROM vm_countries WHERE country = ? AND shield_until > datetime('now')").get(country) as { shield_until: string } | undefined;
  return r?.shield_until ?? null;
}
export async function openRetos(userId: string) {
  return (await db.prepare("SELECT COUNT(*) AS n FROM vm_attacks WHERE user_id = ? AND status = 'esperando'").get(userId) as { n: number }).n;
}

/** Empieza un ataque. Devuelve su id. */
export async function startAttack(user: Who, countryId: string): Promise<string> {
  if (user.role === "admin") throw new UserError("Los administradores no atacan: solo miran.");
  const team = (await ensureMember(user))!;
  const country = countryOf(countryId);
  if (!country || !country.g.length) throw new UserError("Ese país no existe.");
  if (CAPITALS.has(country.id)) throw new UserError("Las capitales no se pueden atacar.");
  return tx(async () => {
    // Si tiene uno a medias, sigue con ese
    const playing = await db.prepare("SELECT id FROM vm_attacks WHERE user_id = ? AND status = 'jugando'").get(user.id) as { id: string } | undefined;
    if (playing) return playing.id;
    const own = (await owners()).get(country.id);
    if (own?.team === team) throw new UserError("Ese país ya es de tu equipo.");
    const shield = own ? await shieldOf(country.id) : null;
    if (shield) {
      const left = Math.max(1, Math.round((Date.parse(shield.replace(" ", "T") + "Z") - Date.now()) / 36e5));
      throw new UserError(`${countryName(country.id)} tiene escudo: se podrá retar dentro de ${left === 1 ? "1 hora" : `${left} horas`}.`);
    }
    const first = !(await db.prepare("SELECT 1 FROM vm_attacks WHERE user_id = ? LIMIT 1").get(user.id));
    let kind: "libre" | "reto" | "guiado" = own ? "reto" : "libre";
    if (first && !own) kind = "guiado";
    if (kind === "reto") await requireUnlock(user, "retos");
    if (kind !== "guiado") {
      if (await attacksToday(user.id) >= await attacksPerDay(user.id)) throw new UserError("Ya has hecho tus ataques de hoy. Vuelven a medianoche, hora de España.");
      if (kind === "reto" && await openRetos(user.id) >= MAX_OPEN_RETOS) throw new UserError(`Ya tienes ${MAX_OPEN_RETOS} retos esperando respuesta. Espera a que terminen.`);
    }
    const qs = await pickQuestions(user.id, kind === "guiado" ? 3 : QUESTIONS);
    const id = uid();
    await db.prepare(
            "INSERT INTO vm_attacks (id, user_id, team, country, kind, day, questions, powers, defender_team) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
          ).run(id, user.id, team, country.id, kind, dayKey(), JSON.stringify(qs), JSON.stringify(await powersOf(user.id)), own?.team ?? null);
    return id;
  }, "vm", "u:" + user.id);
}

type AttackRow = {
  id: string;
  user_id: string | null;
  team: TeamId;
  country: string;
  kind: "libre" | "reto" | "guiado";
  day: string;
  questions: string;
  powers: string;
  score: number | null;
  hits: number | null;
  status: "jugando" | "esperando" | "terminado";
  defender_team: TeamId | null;
  defender_id: string | null;
  defender_powers: string | null;
  deadline: string | null;
  def_by: string | null;
  def_score: number | null;
  def_hits: number | null;
  won: number | null;
  damage: number;
  effect: string | null;
  created_at: string;
  finished_at: string | null;
};

export async function getAttack(id: unknown): Promise<AttackRow | null> {
  if (typeof id !== "string") return null;
  return (await db.prepare("SELECT * FROM vm_attacks WHERE id = ?").get(id) as AttackRow | undefined) ?? null;
}

/** Quién puede responder ahora en cada lado de un ataque. */
async function canPlay(a: AttackRow, side: "a" | "d", user: Who): Promise<boolean> {
  if (side === "a") return a.user_id === user.id && a.status === "jugando";
  if (a.status !== "esperando") return false;
  if (a.def_by) return a.def_by === user.id;
  if (a.defender_id === user.id) return true;
  // Rescate: un compañero del equipo dueño en las últimas 6 horas (o desde el principio con Vigía)
  if (await teamOf(user.id) !== a.defender_team || a.user_id === user.id) return false;
  const lateNow = a.deadline ? parseSql(a.deadline) - Date.now() <= RESCUE_HOURS * 36e5 : false;
  return lateNow || pv(await powersOf(user.id), "vigia") > 0 || !a.defender_id;
}

/** De qué lección sale una pregunta y si ese alumno ya la ha hecho. */
async function lessonOf(userId: string, lessonId: string) {
  const l = await db.prepare("SELECT l.title, EXISTS (SELECT 1 FROM lesson_progress p WHERE p.user_id = ? AND p.lesson_id = l.id) AS done FROM lessons l WHERE l.id = ?").get(userId, lessonId) as
    | { title: string; done: number }
    | undefined;
  return l ? { title: l.title, done: !!l.done } : null;
}

/** Las habilidades de quien juega ese lado (el atacante, las que llevaba al empezar; el defensor, las de ahora). */
async function playPowers(a: AttackRow, side: "a" | "d", user: Who): Promise<Powers> {
  return side === "a" ? (JSON.parse(a.powers || "{}") as Powers) : await powersOf(user.id);
}
/** Tiempo de cada pregunta: 20 s, más lo que dé Reloj. */
const limitOf = (p: Powers) => QUESTION_MS + Math.min(MAX_EXTRA_MS, pv(p, "reloj") * 1000);
const removedOf = (r: { removed: string | null } | undefined) => (r?.removed ? (JSON.parse(r.removed) as number[]) : []);
/** Cuántas respuestas malas puede quitar aún en esta partida (Descarte). */
async function cutsLeft(a: AttackRow, side: "a" | "d", p: Powers) {
  const used = (await db.prepare("SELECT removed FROM vm_answers WHERE attack_id = ? AND side = ? AND removed IS NOT NULL").all(a.id, side) as { removed: string }[]).reduce(
    (n, r) => n + removedOf(r).length,
    0,
  );
  return Math.max(0, pv(p, "quitar") - used);
}

export type Step =
  | {
      done: false;
      idx: number;
      total: number;
      question: string;
      options: string[];
      msLeft: number;
      limit: number;
      score: number;
      /** Descarte: cuántas puede quitar aún y cuáles ya se han quitado en esta pregunta. */
      cuts: number;
      removed: number[];
      /** Remate: si es la última y vale más (1 = doble, 2 = triple). */
      bonus: number;
      /** De qué lección sale y si ya la has hecho. */
      lesson: { title: string; done: boolean } | null;
    }
  | { done: true; total: number; score: number; hits: number };

/** La pregunta que toca ahora. Apunta la hora en que se enseña; si ya se pasó de tiempo, cuenta como fallo y pasa a la siguiente. */
export function currentStep(user: Who, attackId: string, side: "a" | "d"): Promise<Step> {
  return tx(async () => {
    const a = await getAttack(attackId);
    if (!a) throw new UserError("Ese ataque no existe.");
    if (side === "d" && a.status === "esperando" && !a.def_by && await canPlay(a, "d", user))
      await db.prepare("UPDATE vm_attacks SET def_by = ? WHERE id = ? AND def_by IS NULL").run(user.id, a.id);
    const fresh = (await getAttack(attackId))!;
    if (!await canPlay(fresh, side, user)) {
      if (side === "d" && fresh.status === "esperando" && fresh.def_by && fresh.def_by !== user.id) throw new UserError("Ya lo está defendiendo un compañero de tu equipo.");
      if (fresh.status === "terminado") throw new UserError("Esta partida ya ha terminado.");
      throw new UserError("Esta partida ya no es tuya o ya ha terminado.");
    }
    const ids = JSON.parse(fresh.questions) as string[];
    const now = Date.now();
    const p = await playPowers(fresh, side, user);
    const limit = limitOf(p);
    const rows = await db.prepare("SELECT idx, shown_at, answered_at, points FROM vm_answers WHERE attack_id = ? AND side = ? ORDER BY idx").all(a.id, side) as {
      idx: number;
      shown_at: number;
      answered_at: number | null;
      points: number | null;
    }[];
    // Las que se quedaron sin responder a tiempo cuentan como fallo
    for (const r of rows)
      if (r.answered_at === null && now - r.shown_at > limit + GRACE_MS)
        await db.prepare("UPDATE vm_answers SET answered_at = ?, choice = NULL, correct = 0, points = 0 WHERE attack_id = ? AND side = ? AND idx = ?").run(
                    r.shown_at + limit,
                    a.id,
                    side,
                    r.idx,
                  );
    const after = await db.prepare("SELECT idx, shown_at, answered_at, points, correct FROM vm_answers WHERE attack_id = ? AND side = ? ORDER BY idx").all(a.id, side) as {
      idx: number;
      shown_at: number;
      answered_at: number | null;
      points: number | null;
      correct: number | null;
    }[];
    const score = after.reduce((n, r) => n + (r.points ?? 0), 0);
    const open = after.find((r) => r.answered_at === null);
    let idx: number;
    let shown: number;
    if (open) {
      idx = open.idx;
      shown = open.shown_at;
    } else if (after.length < ids.length) {
      idx = after.length;
      shown = now;
      await db.prepare("INSERT INTO vm_answers (attack_id, side, idx, user_id, question_id, shown_at) VALUES (?, ?, ?, ?, ?, ?)").run(a.id, side, idx, user.id, ids[idx], now);
    } else {
      // Remate: la última, si la aciertas, cuenta doble (o triple)
      const last = after[after.length - 1];
      const hits = after.filter((r) => r.correct).length + (last?.correct ? pv(p, "remate") : 0);
      // Cerrar la partida cambia el mapa (países de todos): se coge también la llave del mapa
      await tx(() => finishSide(fresh, side, score, hits), "vm");
      return { done: true, total: ids.length, score, hits };
    }
    const q = await questionById(ids[idx]) ?? await replaceQuestion(a.id, side, idx, ids);
    if (!q) throw new UserError("Falta una pregunta. Avísanos.");
    const row = await db.prepare("SELECT removed FROM vm_answers WHERE attack_id = ? AND side = ? AND idx = ?").get(a.id, side, idx) as { removed: string | null } | undefined;
    return {
      done: false,
      idx,
      total: ids.length,
      question: q.question,
      options: q.options,
      msLeft: Math.max(0, limit - (now - shown)),
      limit,
      score,
      cuts: await cutsLeft(fresh, side, p),
      removed: removedOf(row),
      bonus: idx === ids.length - 1 ? pv(p, "remate") : 0,
      lesson: await lessonOf(user.id, q.lesson_id),
    };
  }, "atk:" + attackId);
}

export type Answer = { correct: boolean; right: number; points: number; explanation: string; late: boolean };

/** Responde la pregunta que toca. La segunda vez que llega la misma respuesta, se ignora y devuelve lo mismo. */
export function answerStep(user: Who, attackId: string, side: "a" | "d", idx: number, choice: number): Promise<Answer> {
  return tx(async () => {
    const a = await getAttack(attackId);
    if (!a || !await canPlay(a, side, user)) throw new UserError("Esta partida ya no es tuya o ya ha terminado.");
    const row = await db.prepare("SELECT question_id, shown_at, answered_at, choice, correct, points FROM vm_answers WHERE attack_id = ? AND side = ? AND idx = ?").get(a.id, side, idx) as
      | { question_id: string; shown_at: number; answered_at: number | null; choice: number | null; correct: number | null; points: number | null }
      | undefined;
    if (!row) throw new UserError("Esa pregunta aún no ha salido.");
    const q = await questionById(row.question_id);
    if (!q) {
      // La pregunta se borró mientras la respondía: no cuenta ni a favor ni en contra
      if (row.answered_at === null)
        await db.prepare("UPDATE vm_answers SET answered_at = ?, choice = NULL, correct = 0, points = 0 WHERE attack_id = ? AND side = ? AND idx = ?").run(Date.now(), a.id, side, idx);
      return { correct: false, right: -1, points: 0, explanation: "", late: false };
    }
    if (row.answered_at !== null)
      return { correct: !!row.correct, right: q.correct, points: row.points ?? 0, explanation: q.explanation, late: row.choice === null };
    const now = Date.now();
    const ms = now - row.shown_at;
    const p = await playPowers(a, side, user);
    const late = ms > limitOf(p) + GRACE_MS;
    const ok = !late && Number.isInteger(choice) && choice === q.correct;
    const lastQ = idx === (JSON.parse(a.questions) as string[]).length - 1;
    const points = questionPoints(ok, Math.min(ms, QUESTION_MS)) * (ok && lastQ ? 1 + pv(p, "remate") : 1);
    await db.prepare("UPDATE vm_answers SET answered_at = ?, choice = ?, correct = ?, points = ? WHERE attack_id = ? AND side = ? AND idx = ?").run(
            now,
            late ? null : choice,
            ok ? 1 : 0,
            points,
            a.id,
            side,
            idx,
          );
    return { correct: ok, right: q.correct, points, explanation: q.explanation, late };
  }, "atk:" + attackId);
}

/** Descarte: quita una respuesta mala de la pregunta que toca. Devuelve las quitadas y cuántas quedan. */
export function cutOption(user: Who, attackId: string, side: "a" | "d", idx: number) {
  return tx(async () => {
    const a = await getAttack(attackId);
    if (!a || !await canPlay(a, side, user)) throw new UserError("Esta partida ya no es tuya o ya ha terminado.");
    const row = await db.prepare("SELECT question_id, shown_at, answered_at, removed FROM vm_answers WHERE attack_id = ? AND side = ? AND idx = ?").get(a.id, side, idx) as
      | { question_id: string; shown_at: number; answered_at: number | null; removed: string | null }
      | undefined;
    if (!row || row.answered_at !== null) throw new UserError("Esa pregunta ya está respondida.");
    const p = await playPowers(a, side, user);
    if (Date.now() - row.shown_at > limitOf(p)) throw new UserError("Se acabó el tiempo.");
    if (await cutsLeft(a, side, p) <= 0) throw new UserError(pv(p, "quitar") ? "Ya has usado tus descartes de esta partida." : "Necesitas un personaje con Descarte.");
    const q = await questionById(row.question_id);
    if (!q) throw new UserError("Esa pregunta ya no existe.");
    const removed = removedOf(row);
    const wrong = q.options.map((_, i) => i).filter((i) => i !== q.correct && !removed.includes(i));
    if (wrong.length <= 1) throw new UserError("Ya solo quedan dos respuestas.");
    removed.push(wrong[randomInt(wrong.length)]);
    await db.prepare("UPDATE vm_answers SET removed = ? WHERE attack_id = ? AND side = ? AND idx = ?").run(JSON.stringify(removed), a.id, side, idx);
    return { removed, cuts: await cutsLeft(a, side, p) };
  }, "atk:" + attackId);
}

/** ¿El equipo atacado va primero en el mapa y le saca al equipo atacante LEADER_GAP países o más? */
async function leaderGap(attacker: string, defender: string) {
  const rows = (await db.prepare("SELECT team, COUNT(*) AS n FROM vm_countries GROUP BY team").all()) as { team: string; n: number }[];
  const count = (t: string) => Number(rows.find((r) => r.team === t)?.n ?? 0);
  const top = Math.max(0, ...rows.map((r) => Number(r.n)));
  return count(defender) === top && count(defender) - count(attacker) >= LEADER_GAP;
}

async function damageOf(a: AttackRow): Promise<number> {
  const p = JSON.parse(a.powers || "{}") as Powers;
  let d = 1 + pv(p, "golpe");
  if (a.user_id) {
    const winsToday = (
      await db.prepare("SELECT COUNT(*) AS n FROM vm_attacks WHERE user_id = ? AND day = ? AND won = 1 AND id <> ?").get(a.user_id, a.day, a.id) as { n: number }
    ).n;
    if (winsToday === 0) d += pv(p, "doble");
  }
  const lost = await db
      .prepare("SELECT 1 FROM vm_log WHERE country = ? AND from_team = ? AND at >= datetime('now', ?)")
      .get(a.country, a.team, `-${REVENGE_HOURS} hours`);
  if (lost) d += pv(p, "revancha");
  // Dado: un tanto por ciento de contar +1 (siempre lo mismo para el mismo ataque)
  if (pv(p, "dado") && roll(`dado:${a.id}`, 100) < pv(p, "dado")) d += 1;
  return Math.min(MAX_DAMAGE, d);
}

/** Un número de 0 a n-1 que sale siempre igual para la misma clave (así repetir no cambia la suerte). */
function roll(key: string, n: number) {
  let h = 2166136261;
  for (const ch of key) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  return h % n;
}

/** Premios personales de una victoria o una derrota (4.6). */
async function prize(userId: string | null, won: boolean, ref: string, powers: Powers, what: string) {
  if (!userId) return;
  const rank = await rankOf(userId);
  // Madrugador: la primera partida del día da monedas, ganes o pierdas (una vez al día)
  if (pv(powers, "madrugador")) await coins(userId, pv(powers, "madrugador"), `madru:${dayKey()}`, "Madrugador: tu primera partida del día");
  if (!won) return coins(userId, scaled(PRIZE.lose, rank), `lose:${ref}`, `Has participado: ${what}`);
  // La primera victoria del día da monedas extra (antes, un sobre: salían demasiados personajes)
  await coins(userId, DAILY_WIN_COINS, `primera:${dayKey()}`, "Tu primera victoria del día");
  // Ruleta: multiplica las monedas de la victoria (a veces nada, a veces mucho)
  const spin = pv(powers, "ruleta") ? ruletaSlots(pv(powers, "ruleta"))[roll(`ruleta:${ref}`, 4)] : 1;
  const won$ = scaled(PRIZE.win, rank) * spin + pv(powers, "botin");
  await coins(userId, won$, `win:${ref}`, `Victoria: ${what}${spin !== 1 ? ` (Ruleta ×${spin})` : ""}`);
  // Equipo: cada compañero que ha jugado hoy recibe monedas (como mucho 20 al día por persona)
  const eq = pv(powers, "equipo");
  const team = await teamOf(userId);
  if (!eq || !team) return;
  const mates = await db
      .prepare(`SELECT DISTINCT a.user_id FROM vm_attacks a JOIN vm_members m ON m.user_id = a.user_id WHERE m.team = ? AND a.day = ? AND a.user_id <> ?`)
      .all(team, dayKey(), userId) as { user_id: string }[];
  for (const m of mates) {
    const got = (
      await db.prepare("SELECT COALESCE(SUM(amount), 0) AS n FROM coin_ledger WHERE user_id = ? AND kind = 'mundo' AND ref LIKE ?").get(m.user_id, `eq:${dayKey()}:%`) as {
        n: number;
      }
    ).n;
    const give = Math.min(eq, EQUIPO_DAY_MAX - got);
    if (give > 0) await coins(m.user_id, give, `eq:${dayKey()}:${ref}`, "Un compañero ha ganado");
  }
}

/** El país cambia de dueño: empieza con la mitad de su defensa y se borra el avance de los demás. */
async function conquer(countryId: string, team: TeamId, from: TeamId | null, byUser: string | null) {
  const c = BY_ID.get(countryId)!;
  await db.prepare(
        "INSERT INTO vm_countries (country, team, defense, since) VALUES (?, ?, ?, datetime('now')) ON CONFLICT(country) DO UPDATE SET team = excluded.team, defense = excluded.defense, since = excluded.since",
      ).run(countryId, team, startDefense(countryId, c.t, await scaleNow()));
  await db.prepare("DELETE FROM vm_progress WHERE country = ?").run(countryId);
  await db.prepare("INSERT INTO vm_log (kind, country, team, from_team, user_id) VALUES (?, ?, ?, ?, ?)").run(from ? "robo" : "conquista", countryId, team, from, byUser);
  if (byUser) await coins(byUser, scaled(PRIZE.conquer, await rankOf(byUser)), `final:${countryId}:${Date.now()}`, `Golpe final: ${c.name}`);
  await noticeTeam(team, `win:${countryId}:${team}:${Date.now()}`, "🎉", `Habéis conquistado ${c.name}`);
  if (from) await noticeTeam(from, `lost:${countryId}:${Date.now()}`, "🔴", `El equipo ${TEAMS[team].name.toLowerCase()} os ha quitado ${c.name}`);
  // La tienda ya no se abre aquí: la abren los Primeros pasos (game-path.ts), para que nada salte fuera de orden.
}

/** Elige quién defiende: ha jugado en los últimos 14 días, no está en su primera semana de juego y tiene menos de 3 defensas pendientes (4.4). */
async function pickDefender(team: TeamId, exclude: string | null): Promise<string | null> {
  const rows = await db
      .prepare(
        `SELECT m.user_id, (SELECT COUNT(*) FROM vm_attacks a WHERE a.defender_id = m.user_id AND a.status = 'esperando') AS pending
       FROM vm_members m
       WHERE m.team = ? AND m.joined_at <= ? AND m.user_id <> ?
         AND EXISTS (SELECT 1 FROM vm_attacks x WHERE (x.user_id = m.user_id OR x.def_by = m.user_id) AND x.created_at >= ?)`,
      )
      .all(team, sql(Date.now() - NEW_DAYS * 864e5), exclude ?? "", activeSince()) as { user_id: string; pending: number }[];
  const ok = rows.filter((r) => r.pending < MAX_PENDING_DEFENSES);
  if (!ok.length) return null;
  const min = Math.min(...ok.map((r) => r.pending));
  const pool = ok.filter((r) => r.pending === min);
  return pool[randomInt(pool.length)].user_id;
}

/** Termina un lado de la partida. */
async function finishSide(a: AttackRow, side: "a" | "d", score: number, hits: number) {
  const what = countryName(a.country);
  if (side === "d") {
    if (a.status !== "esperando") return;
    await db.prepare("UPDATE vm_attacks SET def_score = ?, def_hits = ? WHERE id = ?").run(score, hits, a.id);
    return finishReto(a.id, false);
  }
  if (a.status !== "jugando") return;
  await db.prepare("UPDATE vm_attacks SET score = ?, hits = ? WHERE id = ?").run(score, hits, a.id);
  const need = a.user_id && await isNewbie(a.user_id) ? WIN_FREE_NEW : WIN_FREE;
  const own = (await owners()).get(a.country);
  const powers = JSON.parse(a.powers || "{}") as Powers;

  if (a.kind === "guiado" || a.kind === "libre") {
    // Si mientras jugabas otro equipo se ha quedado el país, cuenta como reto sin defensor
    const won = a.kind === "guiado" || hits >= need;
    let effect = won ? "" : `Hacen falta ${need} aciertos para ganar en un país libre`;
    let damage = 0;
    if (won && !own) {
      damage = await damageOf(a);
      const max = maxDef(a.country, BY_ID.get(a.country)!.t, await scaleNow());
      await db.prepare("INSERT INTO vm_progress (country, team, points) VALUES (?, ?, ?) ON CONFLICT(country, team) DO UPDATE SET points = vm_progress.points + excluded.points").run(
                a.country,
                a.team,
                damage,
              );
      const pts = (await db.prepare("SELECT points FROM vm_progress WHERE country = ? AND team = ?").get(a.country, a.team) as { points: number }).points;
      await db.prepare("UPDATE vm_attacks SET won = 1 WHERE id = ?").run(a.id); // antes de conquistar, para que cuente como ayudante
      if (pts >= max) {
        await conquer(a.country, a.team, null, a.user_id);
        effect = `¡${what} es vuestro!`;
      } else effect = `${what}: tu equipo lleva ${pts} de ${max} victorias. ${max - pts === 1 ? "Falta 1" : `Faltan ${max - pts}`} para que sea vuestro`;
    } else if (won && own) effect = "El país ya tenía dueño: no cambia nada en el mapa";
    await db.prepare("UPDATE vm_attacks SET status = 'terminado', won = ?, damage = ?, effect = ?, finished_at = datetime('now') WHERE id = ?").run(
            won ? 1 : 0,
            damage,
            effect,
            a.id,
          );
    await prize(a.user_id, won, a.id, powers, what);
    return;
  }

  // Reto: si el país ya no es de quien era, se cierra sin efecto en el mapa
  if (!own || moved(a, own) || own.team === a.team) {
    await db.prepare("UPDATE vm_attacks SET status = 'terminado', won = ?, effect = ?, finished_at = datetime('now') WHERE id = ?").run(
            hits >= need ? 1 : 0,
            "El país cambió de dueño mientras jugabas: no cambia nada en el mapa",
            a.id,
          );
    await prize(a.user_id, hits >= need, a.id, powers, what);
    return;
  }
  const defender = await pickDefender(a.defender_team!, a.user_id);
  if (!defender) {
    // Nadie puede defender: se juega como un país libre
    const won = hits >= need;
    await db.prepare("UPDATE vm_attacks SET won = ? WHERE id = ?").run(won ? 1 : 0, a.id);
    await applyReto({ ...a, won: won ? 1 : 0 }, won, null, need);
    return;
  }
  const dp = await powersOf(defender);
  const hours = Math.max(DEFEND_HOURS, pv(dp, "tiempo"));
  const deadline = sql(Date.now() + hours * 36e5);
  await db.prepare("UPDATE vm_attacks SET status = 'esperando', defender_id = ?, defender_powers = ?, deadline = ? WHERE id = ?").run(defender, JSON.stringify(dp), deadline, a.id);
  const attacker = a.user_id ? ((await db.prepare("SELECT name FROM users WHERE id = ?").get(a.user_id) as { name: string } | undefined)?.name ?? "Alguien") : "Alguien";
  await notice(defender, `def:${a.id}`, "⚔️", `${attacker} ataca ${what}. Tienes ${hours} h para defenderlo`, "", `/juego/defender/${a.id}`);
  defer(() =>
    notifyUserByEmail(defender, {
      subject: `⚔️ ${attacker} ataca ${what}`,
      title: `¡Defiende ${what}!`,
      body: `${attacker} ha atacado ${what} en La vuelta al mundo. Tienes ${hours} horas para responder y defender a tu equipo.`,
      ctaLabel: "Defender ahora",
      ctaPath: `/juego/defender/${a.id}`,
    }),
  );
}

/** ¿El país ya no es el que se retó? Cambió de equipo, quedó libre o (cambio de temporada, reconquista) lo perdieron y lo han vuelto a ganar. */
const moved = (a: AttackRow, own: Owner | undefined) => !own || own.team !== a.defender_team || own.since > a.created_at;

/** Termina un reto: responde el defensor o se acaba el tiempo. */
async function finishReto(id: string, timeout: boolean) {
  const a = await getAttack(id);
  if (!a || a.status !== "esperando") return;
  let defScore = timeout ? null : a.def_score;
  if (timeout && a.def_by) {
    // Empezó a defender pero no llegó a cerrar la partida: cuenta lo que respondió
    const r = await db
          .prepare("SELECT COUNT(*) AS n, COALESCE(SUM(points), 0) AS pts, COALESCE(SUM(correct), 0) AS hits FROM vm_answers WHERE attack_id = ? AND side = 'd' AND answered_at IS NOT NULL")
          .get(a.id) as { n: number; pts: number; hits: number };
    if (r.n > 0) {
      defScore = r.pts;
      await db.prepare("UPDATE vm_attacks SET def_score = ?, def_hits = ? WHERE id = ?").run(r.pts, r.hits, a.id);
    }
  }
  // Gana el que tenga más puntos; si empatan, el defensor; si nadie responde a tiempo, el atacante
  const defended = defScore !== null;
  const won = defended ? (a.score ?? 0) > (defScore ?? 0) : true;
  await db.prepare("UPDATE vm_attacks SET won = ? WHERE id = ?").run(won ? 1 : 0, a.id);
  await applyReto({ ...a, won: won ? 1 : 0 }, won, defended ? a.def_by : null);
}

/** `need`: nadie podía defender y se ha jugado como un país libre, con esos aciertos para ganar. */
async function applyReto(a: AttackRow, won: boolean, defenderUser: string | null, need = 0) {
  const what = countryName(a.country);
  const own = (await owners()).get(a.country);
  const powers = JSON.parse(a.powers || "{}") as Powers;
  let effect = "";
  let damage = 0;
  if (!own || moved(a, own)) effect = "El país cambió de dueño: no cambia nada en el mapa";
  else if (won) {
    damage = await damageOf(a);
    // Contra el líder: si el equipo atacado va primero y os saca LEADER_GAP países o más, la victoria cuenta 1 más
    const leader = await leaderGap(a.team, own.team);
    if (leader) damage = Math.min(MAX_DAMAGE, damage + 1);
    // La Muralla puede dejar la defensa hasta WALL_OVER por encima del máximo
    const left = Math.min(own.defense ?? 0, maxDef(a.country, BY_ID.get(a.country)!.t, await scaleNow()) + WALL_OVER) - damage;
    if (left <= 0) {
      await conquer(a.country, a.team, own.team, a.user_id);
      effect = `¡Habéis robado ${what}!`;
    } else {
      await db.prepare("UPDATE vm_countries SET defense = ? WHERE country = ?").run(left, a.country);
      effect = `${what}: ahora ${left === 1 ? "falta 1 victoria" : `faltan ${left} victorias`} para quitárselo`;
    }
  } else {
    const dp = defenderUser ? await powersOf(defenderUser) : {};
    const wall = pv(dp, "muralla");
    const max = maxDef(a.country, BY_ID.get(a.country)!.t, await scaleNow());
    if (wall) await db.prepare("UPDATE vm_countries SET defense = LEAST(?, defense + ?) WHERE country = ?").run(max + WALL_OVER, wall, a.country);
    effect = wall ? `${what} resiste y ahora hacen falta ${wall === 1 ? "1 victoria más" : `${wall} victorias más`} para quitárselo` : need ? `Nadie podía defender ${what}, así que hacían falta ${need} aciertos` : `${what} resiste`;
    // Escudo: nadie puede retar el país durante unas horas
    const shield = pv(dp, "escudo");
    if (shield) {
      await db.prepare("UPDATE vm_countries SET shield_until = datetime('now', ?) WHERE country = ?").run(`+${shield} hours`, a.country);
      effect += ` · 🛡️ escudo ${shield} h`;
    }
    // Contraataque: ataques de más hoy para devolverla
    const back = pv(dp, "contra");
    if (back && defenderUser) {
      await addExtra(defenderUser, "won", back);
      await notice(defenderUser, `contra:${a.id}`, "↩️", `¡Contraataque! Tienes ${back === 1 ? "un ataque más" : `${back} ataques más`} hoy`, `Devuélvesela al equipo ${TEAMS[a.team].name}.`, "/juego");
    }
    if (defenderUser) await db.prepare("INSERT INTO vm_log (kind, country, team, from_team, user_id) VALUES ('defensa', ?, ?, ?, ?)").run(a.country, a.defender_team, a.team, defenderUser);
  }
  if (won && a.user_id && !moved(a, own)) effect += await pique(a, powers, defenderUser ?? a.defender_id, what);
  await db.prepare("UPDATE vm_attacks SET status = 'terminado', damage = ?, effect = ?, finished_at = datetime('now') WHERE id = ?").run(damage, effect, a.id);
  await prize(a.user_id, won, a.id, powers, what);
  if (defenderUser) await prize(defenderUser, !won, `${a.id}:d`, await powersOf(defenderUser), `defensa de ${what}`);
  if (a.user_id)
    await notice(a.user_id, `res:${a.id}`, won ? "🏆" : "🛡️", won ? `Has ganado tu reto en ${what}` : `Te han defendido ${what}`, effect, `/juego/ataque/${a.id}`);
}

/** Habilidades de pique del que gana un reto (Ladrón y Burla). Devuelve lo que se añade al resultado. */
async function pique(a: AttackRow, powers: Powers, victim: string | null, what: string): Promise<string> {
  let out = "";
  const name = async (id: string | null) => (id ? ((await db.prepare("SELECT name FROM users WHERE id = ?").get(id) as { name: string } | undefined)?.name ?? "Alguien") : "Alguien");
  const steal = pv(powers, "ladron");
  if (steal && victim && a.user_id) {
    // Con la fila del robado bloqueada: si a la vez está comprando algo, no se le roba lo que ya ha gastado
    const take = await tx(async () => {
      const t = Math.min(steal, Math.max(0, await balanceOf(victim)));
      if (t > 0) {
        await db.prepare("INSERT INTO coin_ledger (user_id, amount, kind, ref, note) VALUES (?, ?, 'mundo', ?, ?) ON CONFLICT DO NOTHING").run(victim, -t, `robo:${a.id}`, `Te han robado en ${what}`.slice(0, 120));
        await coins(a.user_id!, t, `robado:${a.id}`, `Robo en ${what}`);
      }
      return t;
    }, "u:" + victim);
    if (take > 0) {
      await notice(victim, `robo:${a.id}`, "🦹", `${await name(a.user_id)} te ha robado ${take} monedas`, `Ha ganado el reto en ${what}. ¡Devuélvesela!`, "/juego");
      out += ` · 🦹 ${take} monedas robadas`;
    }
  }
  const mock = pv(powers, "burla");
  if (mock && a.user_id && a.defender_team) {
    await coins(a.user_id, mock, `burla:${a.id}`, `Burla en ${what}`);
    const who = await name(a.user_id);
    const LINES = [`¿Eso era una defensa?`, `Gracias por ${what}, lo cuidaremos bien.`, `Os espero en la próxima.`, `Demasiado fácil.`, `Estudiad un poquito más 😉`];
    await noticeTeam(a.defender_team, `burla:${a.id}`, "😜", `${who}: «${LINES[randomInt(LINES.length)]}»`, `Ha ganado el reto en ${what}. ¿Os vais a dejar?`, "/juego");
    out += ` · 😜 burla enviada`;
  }
  return out;
}

/** Resumen de un ataque para la pantalla de resultado. */
export async function attackSummary(a: AttackRow) {
  const names = await db.prepare("SELECT id, name FROM users WHERE id IN (?, ?, ?)").all(a.user_id ?? "", a.defender_id ?? "", a.def_by ?? "") as { id: string; name: string }[];
  const n = new Map(names.map((r) => [r.id, r.name]));
  return {
    id: a.id,
    country: a.country,
    countryName: countryName(a.country),
    kind: a.kind,
    status: a.status,
    team: a.team,
    defenderTeam: a.defender_team,
    attacker: a.user_id ? (n.get(a.user_id) ?? null) : null,
    defenderId: a.def_by ?? a.defender_id,
    defender: a.def_by ? (n.get(a.def_by) ?? null) : a.defender_id ? (n.get(a.defender_id) ?? null) : null,
    score: a.score,
    hits: a.hits,
    defScore: a.def_score,
    defHits: a.def_hits,
    won: a.won === null ? null : !!a.won,
    damage: a.damage,
    effect: a.effect,
    deadline: a.deadline,
    total: (JSON.parse(a.questions) as string[]).length,
    at: a.finished_at ?? a.created_at,
  };
}
export type AttackSummary = Awaited<ReturnType<typeof attackSummary>>;

/** Retos que tiene que defender (o rescatar) un usuario. */
export async function myDefenses(user: Who) {
  const team = await teamOf(user.id);
  if (!team) return [];
  const rows = await db
      .prepare("SELECT * FROM vm_attacks WHERE status = 'esperando' AND defender_team = ? AND (def_by IS NULL OR def_by = ?) ORDER BY deadline")
      .all(team, user.id) as AttackRow[];
  const ok = await Promise.all(rows.map((a) => canPlay(a, "d", user)));
  return await Promise.all(rows.filter((_, i) => ok[i]).map(attackSummary));
}

export async function myRecent(userId: string, limit = 6) {
  const rows = (await db.prepare("SELECT * FROM vm_attacks WHERE user_id = ? AND status <> 'jugando' ORDER BY created_at DESC LIMIT ?").all(userId, limit)) as AttackRow[];
  return await Promise.all(rows.map(attackSummary));
}

export { ABILITIES };
