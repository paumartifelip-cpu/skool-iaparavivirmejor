import "server-only";
import { db } from "@/lib/core/db";
import { cached } from "@/lib/core/memo";
import { STATS, type StatKey, type Tier } from "@/lib/rewards/card-designs";
import { xpSql } from "@/lib/game/game-rank";
import { levelFor } from "@/lib/rewards/levels";

/**
 * Tu carta de alumno: 6 estadísticas (de 40 a 99) que salen de lo que haces de verdad en la escuela.
 * El número grande de la carta ya no es una «media» aparte: es tu rango del juego (un solo número que importa).
 * El color de la carta va con el rango: Bronce, Plata, Oro y, de Platino para arriba, élite.
 */

export type PlayerCard = {
  userId: string;
  name: string;
  avatar: string | null;
  media: number;
  tier: Tier;
  role: string; // su estadística más alta, en una palabra («Estudioso», «Mentor»…)
  stats: { key: StatKey; code: string; name: string; how: string; value: number }[];
  design: string | null; // diseño especial puesto (null = el de su categoría)
  star: boolean; // es el alumno de la semana (lleva la carta especial)
  level: number;
  badge: string | null;
  nameColor: string | null;
  seen: number; // última media que vio (si ha subido, se celebra)
};

/** De 40 a 99: sube rápido al principio y cuesta más cuanto más alto. */
const curve = (x: number, k: number) => Math.min(99, 40 + Math.round(59 * (1 - Math.exp(-Math.max(0, x) / k))));

type Raw = {
  name: string;
  avatar: string | null;
  card_design: string | null;
  badge: string | null;
  name_color: string | null;
  card_seen: number;
  days30: number;
  lessons: number;
  passed: number;
  perfect: number;
  posts: number;
  comments: number;
  likes: number;
  cards: number;
  levels: number;
  holos: number;
  points: number;
};

const RAW = `SELECT u.name, u.avatar, u.card_design, u.badge, u.name_color, u.card_seen,
  (SELECT COUNT(*) FROM user_days d WHERE d.user_id = u.id AND d.day >= sqldate('now', '-30 days')) AS days30,
  (SELECT COUNT(*) FROM lesson_progress p WHERE p.user_id = u.id) AS lessons,
  (SELECT COUNT(*) FROM quiz_results q WHERE q.user_id = u.id AND q.xp >= 3) AS passed,
  (SELECT COUNT(*) FROM quiz_results q WHERE q.user_id = u.id AND q.best_score = q.total) AS perfect,
  (SELECT COUNT(*) FROM posts x WHERE x.user_id = u.id) AS posts,
  (SELECT COUNT(*) FROM comments x WHERE x.user_id = u.id) AS comments,
  (SELECT COUNT(*) FROM likes l WHERE l.author_id = u.id) AS likes,
  (SELECT COUNT(*) FROM user_cards c WHERE c.user_id = u.id) AS cards,
  (SELECT COALESCE(SUM(c.level - 1), 0) FROM user_cards c WHERE c.user_id = u.id) AS levels,
  (SELECT COUNT(*) FROM user_cards c WHERE c.user_id = u.id AND c.holo_at IS NOT NULL) AS holos,
  ${xpSql("u.id")} AS points
  FROM users u WHERE u.id = ?`;

export function statValues(r: Pick<Raw, "days30" | "lessons" | "passed" | "perfect" | "posts" | "comments" | "likes" | "cards" | "levels" | "holos">) {
  return {
    con: curve(r.days30, 12),
    cur: curve(r.lessons, 45),
    tes: curve(r.passed + r.perfect, 16),
    com: curve(r.posts * 3 + r.comments, 30),
    ayu: curve(r.likes, 35),
    col: curve(r.cards * 3 + r.levels * 2 + r.holos * 3, 22),
  } satisfies Record<StatKey, number>;
}

/** Color de la carta según el rango: 5 rangos por escalón (Bronce I–V, Plata I–V…). */
const rankTier = (rank: number): Tier => (["bronce", "plata", "oro"] as const)[Math.floor((rank - 1) / 5)] ?? "elite";

export async function playerCard(userId: string): Promise<PlayerCard | null> {
  const r = await db.prepare(RAW).get(userId) as Raw | undefined;
  if (!r) return null;
  const v = statValues(r);
  const media = levelFor(r.points); // tu rango (1, 2, 3…)
  const top = STATS.reduce((best, s) => (v[s.key] > v[best.key] ? s : best), STATS[0]);
  const star = false;
  return {
    userId,
    name: r.name,
    avatar: r.avatar,
    media,
    tier: rankTier(media),
    role: media <= 1 ? "Nuevo" : top.role,
    stats: STATS.map((s) => ({ ...s, value: v[s.key] })),
    design: star ? "semana" : r.card_design,
    star,
    level: levelFor(r.points),
    badge: r.badge,
    nameColor: r.name_color,
    seen: r.card_seen,
  };
}

/** Media y categoría de varios alumnos a la vez (para la comunidad). Se guarda 60 s. */
export async function mediasOf(ids: string[]): Promise<Map<string, { media: number; tier: Tier }>> {
  const out = new Map<string, { media: number; tier: Tier }>();
  for (const id of new Set(ids)) {
    const m = await cached(`media:${id}`, 60_000, async () => {
      const c = await playerCard(id);
      return c ? { media: c.media, tier: c.tier } : null;
    });
    if (m) out.set(id, m);
  }
  return out;
}

/** Apunta que ya ha visto su media actual (para no repetir la celebración). */
export async function markCardSeen(userId: string, media: number) {
  await db.prepare("UPDATE users SET card_seen = ? WHERE id = ? AND card_seen < ?").run(media, userId, media);
}
