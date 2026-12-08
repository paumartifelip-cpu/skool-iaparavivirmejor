import "server-only";
import { db } from "@/lib/core/db";
import { schoolDay } from "@/lib/core/today";
import { levelFor } from "@/lib/rewards/levels";

/** Lo que se cuenta para los logros de un usuario. */
export type Stats = {
  lessons: number;
  lessonsToday: number;
  courses: number;
  cards: number;
  posts: number;
  comments: number;
  likesReceived: number;
  likesGiven: number;
  streak: number;
  bestStreak: number;
  profileDone: boolean;
  onMap: boolean;
  nightOwl: boolean;
  quizzesPassed: number;
  quizzesPerfect: number;
  chests: number;
  weeklyWins: number;
  earlyBird: boolean;
  goldens: number;
  lucky: boolean;
  daysMember: number;
};

export type Achievement = {
  code: string;
  emoji: string;
  name: string;
  desc: string;
  xp: number;
  tier: "bronce" | "plata" | "oro" | "diamante";
  /** progreso actual y objetivo (para la barra) */
  progress: (s: Stats) => [number, number];
  /** Logro secreto: sale como «???» hasta conseguirlo. */
  secret?: boolean;
  /** Huevo de pascua que se descubre en el navegador (lo da foundEgg, no el cálculo de estadísticas). */
  egg?: boolean;
};

const n = (get: (s: Stats) => number, goal: number) => (s: Stats): [number, number] => [Math.min(get(s), goal), goal];
const b = (get: (s: Stats) => boolean) => (s: Stats): [number, number] => [get(s) ? 1 : 0, 1];

// Catálogo de logros. Para añadir uno nuevo basta con escribirlo aquí.
export const ACHIEVEMENTS: Achievement[] = [
  // Aprender
  { code: "primer-paso", emoji: "👣", name: "Primer paso", desc: "Completa tu primera lección", xp: 5, tier: "bronce", progress: n((s) => s.lessons, 1) },
  { code: "aprendiz-voraz", emoji: "📚", name: "Aprendiz voraz", desc: "Completa 25 lecciones", xp: 20, tier: "plata", progress: n((s) => s.lessons, 25) },
  { code: "devoralecciones", emoji: "🧠", name: "Devoralecciones", desc: "Completa 100 lecciones", xp: 60, tier: "oro", progress: n((s) => s.lessons, 100) },
  { code: "maraton", emoji: "🏃", name: "Maratón", desc: "Completa 5 lecciones en un mismo día", xp: 15, tier: "plata", progress: n((s) => s.lessonsToday, 5) },
  { code: "graduado", emoji: "🎓", name: "Graduado", desc: "Termina un curso entero", xp: 15, tier: "plata", progress: n((s) => s.courses, 1) },
  { code: "triple-corona", emoji: "👑", name: "Triple corona", desc: "Termina 3 cursos", xp: 40, tier: "oro", progress: n((s) => s.courses, 3) },
  { code: "erudito", emoji: "🦉", name: "Erudito", desc: "Termina 10 cursos", xp: 120, tier: "diamante", progress: n((s) => s.courses, 10) },
  { code: "primer-test", emoji: "✅", name: "Examen superado", desc: "Aprueba tu primer test de una lección", xp: 5, tier: "bronce", progress: n((s) => s.quizzesPassed, 1) },
  { code: "perfeccionista", emoji: "🎯", name: "Perfeccionista", desc: "Saca un pleno en 10 tests", xp: 30, tier: "oro", progress: n((s) => s.quizzesPerfect, 10) },
  { code: "cofre-1", emoji: "🎁", name: "Cazatesoros", desc: "Abre tu primer cofre diario", xp: 5, tier: "bronce", progress: n((s) => s.chests, 1) },
  { code: "cofre-30", emoji: "💰", name: "Pirata de la IA", desc: "Abre 30 cofres diarios", xp: 60, tier: "oro", progress: n((s) => s.chests, 30) },
  { code: "reto-1", emoji: "🏁", name: "Retador", desc: "Completa un reto semanal", xp: 10, tier: "plata", progress: n((s) => s.weeklyWins, 1) },
  { code: "reto-10", emoji: "🏆", name: "Campeón de retos", desc: "Completa 10 retos semanales", xp: 100, tier: "diamante", progress: n((s) => s.weeklyWins, 10) },
  // Coleccionar
  { code: "coleccionista", emoji: "🎴", name: "Coleccionista", desc: "Consigue 5 cromos del álbum", xp: 25, tier: "plata", progress: n((s) => s.cards, 5) },
  { code: "album-lleno", emoji: "🏆", name: "Medio álbum", desc: "Consigue 25 cromos del álbum", xp: 100, tier: "diamante", progress: n((s) => s.cards, 25) },
  // Constancia
  { code: "racha-3", emoji: "🔥", name: "En llamas", desc: "Entra 3 días seguidos", xp: 5, tier: "bronce", progress: n((s) => s.bestStreak, 3) },
  { code: "racha-7", emoji: "⚡", name: "Semana perfecta", desc: "Entra 7 días seguidos", xp: 15, tier: "plata", progress: n((s) => s.bestStreak, 7) },
  { code: "racha-30", emoji: "🌋", name: "Imparable", desc: "Entra 30 días seguidos", xp: 60, tier: "oro", progress: n((s) => s.bestStreak, 30) },
  { code: "racha-100", emoji: "💎", name: "Leyenda de la constancia", desc: "Entra 100 días seguidos", xp: 200, tier: "diamante", progress: n((s) => s.bestStreak, 100) },
  { code: "buho", emoji: "🦇", name: "Búho nocturno", desc: "Completa una lección entre las 0 h y las 5 h", xp: 5, tier: "bronce", progress: b((s) => s.nightOwl) },
  // Comunidad
  { code: "rompehielos", emoji: "👋", name: "Rompehielos", desc: "Escribe tu primera publicación", xp: 5, tier: "bronce", progress: n((s) => s.posts, 1) },
  { code: "conversador", emoji: "💬", name: "Conversador", desc: "Escribe 10 comentarios", xp: 10, tier: "bronce", progress: n((s) => s.comments, 10) },
  { code: "alma-comunidad", emoji: "🤝", name: "Alma de la comunidad", desc: "Escribe 100 comentarios", xp: 50, tier: "oro", progress: n((s) => s.comments, 100) },
  { code: "generoso", emoji: "💛", name: "Generoso", desc: "Da 20 «me gusta» a otros", xp: 10, tier: "bronce", progress: n((s) => s.likesGiven, 20) },
  { code: "popular", emoji: "🌟", name: "Popular", desc: "Recibe 10 «me gusta»", xp: 10, tier: "plata", progress: n((s) => s.likesReceived, 10) },
  { code: "influencer", emoji: "🚀", name: "Influencer", desc: "Recibe 100 «me gusta»", xp: 50, tier: "oro", progress: n((s) => s.likesReceived, 100) },
  // Perfil
  { code: "presentado", emoji: "🪪", name: "Bien presentado", desc: "Pon foto y «sobre mí» en tu perfil", xp: 5, tier: "bronce", progress: b((s) => s.profileDone) },
  { code: "en-el-mapa", emoji: "📍", name: "En el mapa", desc: "Ponte en el mapa de la comunidad", xp: 5, tier: "bronce", progress: b((s) => s.onMap) },

  // Secretos (huevos de pascua): no se dice cómo se consiguen hasta tenerlos.
  { code: "midas", emoji: "✨", name: "Toque de Midas", desc: "Te salió una lección dorada", xp: 10, tier: "oro", secret: true, progress: n((s) => s.goldens, 1) },
  { code: "rey-midas", emoji: "👑", name: "Rey Midas", desc: "Has encontrado 5 lecciones doradas", xp: 40, tier: "diamante", secret: true, progress: n((s) => s.goldens, 5) },
  { code: "trebol", emoji: "🍀", name: "Trébol de cuatro hojas", desc: "Entraste justo el día de suerte que te tocaba (1 entre 150)", xp: 15, tier: "oro", secret: true, progress: b((s) => s.lucky) },
  { code: "madrugador", emoji: "🌅", name: "Madrugador", desc: "Completaste una lección entre las 5 y las 7 de la mañana", xp: 5, tier: "plata", secret: true, progress: b((s) => s.earlyBird) },
  { code: "konami", emoji: "🕹️", name: "Código secreto", desc: "Escribiste el código de los videojuegos: ↑ ↑ ↓ ↓ ← → ← → B A", xp: 10, tier: "oro", secret: true, egg: true, progress: b(() => false) },
  { code: "curioso", emoji: "🔍", name: "Curioso de verdad", desc: "Pulsaste el logo 7 veces seguidas para ver qué pasaba", xp: 5, tier: "plata", secret: true, egg: true, progress: b(() => false) },
  { code: "once-once", emoji: "🌠", name: "Pide un deseo", desc: "Estabas en la web justo a las 11:11", xp: 5, tier: "plata", secret: true, egg: true, progress: b(() => false) },
  { code: "aniversario", emoji: "🎂", name: "Un año juntos", desc: "Cumpliste un año en la comunidad", xp: 30, tier: "diamante", secret: true, progress: b((s) => s.daysMember >= 365) },
  { code: "autoestopista", emoji: "🌌", name: "Autoestopista galáctico", desc: "Buscaste el sentido de la vida, el universo y todo lo demás", xp: 5, tier: "plata", secret: true, egg: true, progress: b(() => false) },
];

/** Huevos que se pueden descubrir desde el navegador. */
export const EGG_CODES = new Set(ACHIEVEMENTS.filter((a) => a.egg).map((a) => a.code));

/** Día de suerte: 1 de cada 150 días, distinto para cada persona y fijo (no cambia al recargar). */
export function isLuckyDay(userId: string, day = new Date().toISOString().slice(0, 10)) {
  let h = 2166136261;
  for (const ch of `${userId}:${day}:trebol`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return (h >>> 0) % 150 === 0;
}


// ---------- Rachas ----------

function dayDiff(a: string, b: string) {
  return Math.round((Date.parse(a) - Date.parse(b)) / 864e5);
}

/** Racha actual (cuenta si hoy o ayer hubo actividad) y mejor racha histórica. */
export async function streakOf(userId: string): Promise<{ current: number; best: number; days: string[] }> {
  const days = (await db.prepare("SELECT day FROM user_days WHERE user_id = ? ORDER BY day DESC LIMIT 400").all(userId) as { day: string }[]).map(
    (r) => r.day
  );
  const today = schoolDay();
  let current = 0;
  if (days.length && dayDiff(today, days[0]) <= 1) {
    current = 1;
    for (let i = 1; i < days.length && dayDiff(days[i - 1], days[i]) === 1; i++) current++;
  }
  let best = 0;
  let run = 0;
  for (let i = 0; i < days.length; i++) {
    run = i > 0 && dayDiff(days[i - 1], days[i]) === 1 ? run + 1 : 1;
    best = Math.max(best, run);
  }
  return { current, best, days };
}

// ---------- Cálculo ----------

export async function statsOf(userId: string): Promise<Stats> {
  const q = async <T>(sql: string, ...p: string[]) => await db.prepare(sql).get(...p) as T;
  // El recuento y la racha a la vez (no dependen uno de otro).
  const [c, s] = await Promise.all([q<Record<string, number>>(
      `SELECT
      (SELECT COUNT(*) FROM lesson_progress WHERE user_id = ?1) AS lessons,
      (SELECT COUNT(*) FROM lesson_progress WHERE user_id = ?1 AND sqldate(completed_at) = sqldate('now')) AS lessonsToday,
      (SELECT COUNT(*) FROM user_cards uc JOIN cards k ON k.id = uc.card_id WHERE uc.user_id = ?1 AND k.course_id IS NOT NULL AND uc.earned_at IS NOT NULL) AS courses,
      (SELECT COUNT(*) FROM user_cards u JOIN cards k ON k.id = u.card_id WHERE u.user_id = ?1 AND (k.course_id IS NOT NULL OR k.season IS NOT NULL)) AS cards,
      (SELECT COUNT(*) FROM posts WHERE user_id = ?1) AS posts,
      (SELECT COUNT(*) FROM comments WHERE user_id = ?1) AS comments,
      (SELECT COUNT(*) FROM likes WHERE author_id = ?1) AS likesReceived,
      (SELECT COUNT(*) FROM likes WHERE user_id = ?1) AS likesGiven,
      (SELECT COUNT(*) FROM lesson_progress WHERE user_id = ?1
         AND EXTRACT(HOUR FROM completed_at::timestamp + interval '1 hour')::int < 5) AS nightOwl,
      (SELECT (avatar IS NOT NULL AND length(trim(COALESCE(bio, ''))) > 0) FROM users WHERE id = ?1) AS profileDone,
      (SELECT lat IS NOT NULL FROM users WHERE id = ?1) AS onMap,
      (SELECT COUNT(*) FROM quiz_results WHERE user_id = ?1 AND xp >= 3) AS quizzesPassed,
      (SELECT COUNT(*) FROM quiz_results WHERE user_id = ?1 AND best_score = total) AS quizzesPerfect,
      (SELECT COUNT(*) FROM rewards WHERE user_id = ?1 AND kind = 'daily') AS chests,
      (SELECT COUNT(*) FROM rewards WHERE user_id = ?1 AND kind = 'weekly') AS weeklyWins,
      (SELECT COUNT(*) FROM rewards WHERE user_id = ?1 AND kind = 'golden') AS goldens,
      (SELECT COUNT(*) FROM lesson_progress WHERE user_id = ?1
         AND EXTRACT(HOUR FROM completed_at::timestamp + interval '1 hour')::int BETWEEN 5 AND 6) AS earlyBird,
      (SELECT FLOOR(EXTRACT(EPOCH FROM (now() AT TIME ZONE 'UTC' - created_at::timestamp)) / 86400)::int FROM users WHERE id = ?1) AS daysMember`,
      userId
    ), streakOf(userId)]);
  return {
    lessons: c.lessons,
    lessonsToday: c.lessonsToday,
    courses: c.courses,
    cards: c.cards,
    posts: c.posts,
    comments: c.comments,
    likesReceived: c.likesReceived,
    likesGiven: c.likesGiven,
    streak: s.current,
    bestStreak: s.best,
    profileDone: !!c.profileDone,
    onMap: !!c.onMap,
    nightOwl: c.nightOwl > 0,
    quizzesPassed: c.quizzesPassed,
    quizzesPerfect: c.quizzesPerfect,
    chests: c.chests,
    weeklyWins: c.weeklyWins,
    earlyBird: c.earlyBird > 0,
    goldens: c.goldens,
    lucky: isLuckyDay(userId),
    daysMember: c.daysMember ?? 0,
  };
}

/** Guarda los logros recién conseguidos (con su XP). Se llama en cada visita: es barato. */
export async function checkAchievements(userId: string) {
  // Lo que ya tiene y sus números, a la vez: un viaje a la base de datos en vez de tres.
  const [rows, s] = await Promise.all([
    db.prepare("SELECT code FROM user_achievements WHERE user_id = ?").all(userId) as Promise<{ code: string }[]>,
    statsOf(userId),
  ]);
  const have = new Set(rows.map((r) => r.code));
  const ins = db.prepare("INSERT INTO user_achievements (user_id, code, xp) VALUES (?, ?, ?) ON CONFLICT DO NOTHING");
  const fresh = ACHIEVEMENTS.filter((a) => {
    if (have.has(a.code) || a.egg) return false;
    const [cur, goal] = a.progress(s);
    return cur >= goal;
  });
  await Promise.all(fresh.map((a) => ins.run(userId, a.code, a.xp)));
}

export async function earnedAchievements(userId: string): Promise<{ code: string; earned_at: string }[]> {
  return await db.prepare("SELECT code, earned_at FROM user_achievements WHERE user_id = ? ORDER BY earned_at").all(userId) as {
    code: string;
    earned_at: string;
  }[];
}

export type Celebration =
  | { type: "achievement"; code: string; emoji: string; name: string; desc: string; xp: number; tier: Achievement["tier"]; secret: boolean }
  | { type: "level"; level: number };

/** Logros sin ver y subidas de nivel pendientes de celebrar. */
export async function pendingCelebrations(userId: string, xp: number | Promise<number>): Promise<Celebration[]> {
  const out: Celebration[] = [];
  // Los logros sin ver, el último rango celebrado y la XP, todo a la vez.
  const [unseen, lastRow, points] = await Promise.all([
    db.prepare("SELECT code FROM user_achievements WHERE user_id = ? AND seen_at IS NULL ORDER BY earned_at").all(userId) as Promise<{ code: string }[]>,
    db.prepare("SELECT last_rank FROM users WHERE id = ?").get(userId) as Promise<{ last_rank: number }>,
    xp,
  ]);
  for (const r of unseen) {
    const a = ACHIEVEMENTS.find((x) => x.code === r.code);
    if (a) out.push({ type: "achievement", code: a.code, emoji: a.emoji, name: a.name, desc: a.desc, xp: a.xp, tier: a.tier, secret: !!a.secret });
  }
  // last_rank 0 = aún sin apuntar (al pasar del nivel viejo al rango único): se apunta sin celebrar
  const last = lastRow.last_rank;
  const lvl = levelFor(points);
  if (last && lvl > last) out.push({ type: "level", level: lvl });
  else if (lvl !== last) await db.prepare("UPDATE users SET last_rank = ? WHERE id = ?").run(lvl, userId);
  return out;
}
