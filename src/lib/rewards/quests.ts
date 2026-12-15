import "server-only";
import { db } from "@/lib/core/db";
import { LESSON_KEY } from "@/lib/courses/copies";

// Misiones diarias y reto semanal. Los días y semanas se cuentan en UTC (igual que las rachas).

export type Quest = { code: string; emoji: string; text: string; done: number; goal: number };
export type DailyState = { day: string; quests: Quest[]; complete: boolean; claimedXp: number | null };
export type WeeklyState = { week: string; quest: Quest; reward: number; endsIn: string; claimedXp: number | null };

type Counter = (userId: string, since: string) => Promise<number>;
const count = (sql: string): Counter => async (userId, since) => (await db.prepare(sql).get(userId, since) as { n: number }).n;

const C = {
  // Las lecciones copiadas en dos cursos cuentan una vez
  lessons: count(`SELECT COUNT(DISTINCT ${LESSON_KEY("l")}) AS n FROM lesson_progress p JOIN lessons l ON l.id = p.lesson_id WHERE p.user_id = ? AND p.completed_at >= ?`),
  comments: count("SELECT COUNT(*) AS n FROM comments WHERE user_id = ? AND created_at >= ?"),
  posts: count("SELECT COUNT(*) AS n FROM posts WHERE user_id = ? AND created_at >= ?"),
  likesGiven: count("SELECT COUNT(*) AS n FROM likes WHERE user_id = ? AND created_at >= ?"),
  likesReceived: count("SELECT COUNT(*) AS n FROM likes WHERE author_id = ? AND created_at >= ?"),
  quizzes: count("SELECT COUNT(*) AS n FROM quiz_results WHERE user_id = ? AND xp >= 3 AND updated_at >= ?"),
  cards: count("SELECT COUNT(*) AS n FROM user_cards u JOIN cards k ON k.id = u.card_id WHERE u.user_id = ? AND (k.course_id IS NOT NULL OR k.season IS NOT NULL) AND u.unlocked_at >= ?"),
  activeDays: count("SELECT COUNT(*) AS n FROM user_days WHERE user_id = ? AND day >= sqldate(?)"),
};

type Def = { code: string; emoji: string; text: (g: number) => string; goal: number; counter: Counter };

// Misión fija de cada día + 2 que rotan
const DAILY_FIXED: Def = { code: "entrar", emoji: "👋", text: () => "Entra en la escuela", goal: 1, counter: C.activeDays };
const DAILY_POOL: Def[] = [
  { code: "leccion", emoji: "📘", text: () => "Completa 1 lección", goal: 1, counter: C.lessons },
  { code: "lecciones2", emoji: "📚", text: (g) => `Completa ${g} lecciones`, goal: 2, counter: C.lessons },
  { code: "comenta", emoji: "💬", text: () => "Comenta en la comunidad", goal: 1, counter: C.comments },
  { code: "likes", emoji: "💛", text: (g) => `Da ${g} ${g === 1 ? "Paúnto" : "Paúntos"}`, goal: 3, counter: C.likesGiven },
  { code: "test", emoji: "🧠", text: () => "Aprueba un test", goal: 1, counter: C.quizzes },
  { code: "publica", emoji: "✍️", text: () => "Escribe una publicación", goal: 1, counter: C.posts },
];

const WEEKLY_POOL: Def[] = [
  { code: "w-lecciones", emoji: "📚", text: (g) => `Completa ${g} lecciones esta semana`, goal: 7, counter: C.lessons },
  { code: "w-comentarios", emoji: "💬", text: (g) => `Escribe ${g} comentarios útiles`, goal: 5, counter: C.comments },
  { code: "w-dias", emoji: "🔥", text: (g) => `Entra ${g} días distintos`, goal: 5, counter: C.activeDays },
  { code: "w-tests", emoji: "🧠", text: (g) => `Aprueba ${g} tests`, goal: 3, counter: C.quizzes },
  { code: "w-cromo", emoji: "🎴", text: () => "Consigue un cromo nuevo (termina un curso)", goal: 1, counter: C.cards },
  { code: "w-ayuda", emoji: "🌟", text: (g) => `Recibe ${g} ${g === 1 ? "Paúnto" : "Paúntos"} ayudando a otros`, goal: 5, counter: C.likesReceived },
];
export const WEEKLY_REWARD = 30;

/** Número pseudoaleatorio estable a partir de un texto (para que la rotación sea igual para todos). */
function hash(s: string) {
  let h = 2166136261;
  for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
}

export function todayKey(d = new Date()) {
  return d.toISOString().slice(0, 10);
}

/** Semana ISO: «2026-W49» y el lunes en que empieza. */
export function weekKey(d = new Date()) {
  const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const dow = (t.getUTCDay() + 6) % 7;
  const monday = new Date(t.getTime() - dow * 864e5);
  const thursday = new Date(monday.getTime() + 3 * 864e5);
  const jan1 = new Date(Date.UTC(thursday.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((thursday.getTime() - jan1.getTime()) / 864e5 + 1) / 7);
  return { key: `${thursday.getUTCFullYear()}-W${String(week).padStart(2, "0")}`, monday };
}

async function claimed(userId: string, kind: string, period: string) {
  const r = await db.prepare("SELECT xp FROM rewards WHERE user_id = ? AND kind = ? AND period = ?").get(userId, kind, period) as
    | { xp: number }
    | undefined;
  return r?.xp ?? null;
}

const toQuest = async (d: Def, userId: string, since: string): Promise<Quest> => ({
  code: d.code,
  emoji: d.emoji,
  text: d.text(d.goal),
  goal: d.goal,
  done: Math.min(d.goal, await d.counter(userId, since)),
});

export function dailyDefs(day: string): Def[] {
  const h = hash(day);
  const first = DAILY_POOL[h % DAILY_POOL.length];
  // La segunda misión tiene que medir otra cosa (no «1 lección» y «2 lecciones» el mismo día)
  const rest = DAILY_POOL.filter((d) => d.counter !== first.counter);
  return [DAILY_FIXED, first, rest[(h >>> 8) % rest.length]];
}

export async function dailyState(userId: string): Promise<DailyState> {
  const day = todayKey();
  const since = `${day} 00:00:00`;
  // Las tres misiones y si ya se cobró el cofre, a la vez.
  const [quests, claimedXp] = await Promise.all([
    Promise.all(dailyDefs(day).map((d) => toQuest(d, userId, since))) as Promise<Quest[]>,
    claimed(userId, "daily", day),
  ]);
  return { day, quests, complete: quests.every((q) => q.done >= q.goal), claimedXp };
}

export function weeklyDef(week: string): Def {
  return WEEKLY_POOL[hash(week) % WEEKLY_POOL.length];
}

export async function weeklyState(userId: string): Promise<WeeklyState> {
  const { key, monday } = weekKey();
  const since = monday.toISOString().slice(0, 10) + " 00:00:00";
  const left = monday.getTime() + 7 * 864e5 - Date.now();
  const days = Math.floor(left / 864e5);
  const hours = Math.floor((left % 864e5) / 36e5);
  const [quest, claimedXp] = await Promise.all([toQuest(weeklyDef(key), userId, since), claimed(userId, "weekly", key)]);
  return {
    week: key,
    quest,
    reward: WEEKLY_REWARD,
    endsIn: days > 0 ? `${days} d ${hours} h` : `${hours} h`,
    claimedXp,
  };
}

/** Cuántos retos semanales ha completado (para el logro). */
export async function weeklyWins(userId: string): Promise<number> {
  return (await db.prepare("SELECT COUNT(*) AS n FROM rewards WHERE user_id = ? AND kind = 'weekly'").get(userId) as { n: number }).n;
}
