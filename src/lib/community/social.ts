import "server-only";
import { cache } from "react";
import { db } from "@/lib/core/db";
import { defer } from "@/lib/core/defer";
import { cached } from "@/lib/core/memo";
import { schoolDay } from "@/lib/core/today";
import { xpOf, xpSql } from "@/lib/game/game-rank";
import { levelFor } from "@/lib/rewards/levels";

// ---------- Utilidades ----------

/** "2026-12-02 17:24:00" (UTC) -> "hace 3 h" */
export function timeAgo(sqlDate: string): string {
  const d = new Date(sqlDate.replace(" ", "T") + (sqlDate.includes("Z") ? "" : "Z"));
  const s = Math.max(0, (Date.now() - d.getTime()) / 1000);
  if (s < 60) return "ahora";
  if (s < 3600) return `hace ${Math.floor(s / 60)} min`;
  if (s < 86400) return `hace ${Math.floor(s / 3600)} h`;
  if (s < 86400 * 7) return `hace ${Math.floor(s / 86400)} d`;
  return d.toLocaleDateString("es-ES", { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/Madrid" });
}

/** Tu rango como número (1, 2, 3…): el mismo del juego. */
export async function levelOf(userId: string): Promise<number> {
  return levelFor(await xpOf(userId));
}

/** Marca al usuario como conectado (como mucho una vez por minuto). */
// Lo que ya se apuntó en esta copia de la web (cada página no tiene que volver a escribirlo).
const touched = new Map<string, { day: string; at: number }>();

/**
 * Apunta el día (para la racha) y la última visita, como mucho una vez por minuto. Devuelve si es la primera visita del día aquí.
 * Con cache(): la cabecera, los avisos y el Inicio lo llaman a la vez y los tres esperan a que el día esté apuntado
 * (si no, uno leería la racha de ayer).
 */
export const touchUser = cache(async (userId: string): Promise<boolean> => {
  const day = schoolDay();
  const now = Date.now();
  const last = touched.get(userId);
  if (last && last.day === day && now - last.at < 60_000) return false;
  if (touched.size > 5000) touched.clear();
  touched.set(userId, { day, at: now });
  // «Última visita» se guarda en segundo plano tras enviar la respuesta: no frena la página.
  defer(() =>
    db
      .prepare("UPDATE users SET last_seen_at = datetime('now') WHERE id = ? AND (last_seen_at IS NULL OR last_seen_at < datetime('now', '-1 minute'))")
      .run(userId),
  );
  if (last?.day !== day) {
    await db.prepare("INSERT INTO user_days (user_id, day) VALUES (?, ?) ON CONFLICT DO NOTHING").run(userId, day);
    return true;
  }
  return false;
});

// ---------- Comunidad ----------

export type Category = { id: string; name: string; emoji: string; position: number; admins_only: number };

export async function listCategories(): Promise<Category[]> {
  return cached(
    "categories",
    60_000,
    async () => (await db.prepare("SELECT id, name, emoji, position, admins_only FROM categories ORDER BY position, id").all()) as Category[],
    ["categories"],
  );
}

export type PostRow = {
  id: string;
  title: string;
  body: string;
  pinned: number;
  created_at: string;
  updated_at: string | null;
  category_id: string | null;
  category_name: string | null;
  category_emoji: string | null;
  user_id: string;
  user_name: string;
  user_avatar: string | null;
  user_points: number;
  user_color: string | null; // color del nombre (mercado)
  user_badge: string | null; // insignia (mercado)
  user_frame: string | null; // marco de foto
  likes: number;
  liked: number;
  comments: number;
  last_comment_at: string | null;
};

const POST_SELECT = `
  p.id, p.title, p.body, p.pinned, p.created_at, p.updated_at, p.category_id,
  c.name AS category_name, c.emoji AS category_emoji,
  u.id AS user_id, u.name AS user_name, u.avatar AS user_avatar,
  u.name_color AS user_color, u.badge AS user_badge, u.frame AS user_frame,
  ${xpSql("u.id")} AS user_points,
  (SELECT COUNT(*) FROM likes l WHERE l.kind = 'post' AND l.target_id = p.id) AS likes,
  (SELECT COUNT(*) FROM likes l WHERE l.kind = 'post' AND l.target_id = p.id AND l.user_id = ?) AS liked,
  (SELECT COUNT(*) FROM comments m WHERE m.post_id = p.id) AS comments,
  (SELECT MAX(created_at) FROM comments m WHERE m.post_id = p.id) AS last_comment_at`;

export const POSTS_PER_PAGE = 20;

export async function listPosts(viewerId: string, opts: { categoryId?: string; sort?: string; page?: number }) {
  const where = opts.categoryId ? "WHERE p.category_id = ?" : "";
  const order =
    opts.sort === "top"
      ? "likes DESC, p.created_at DESC"
      : opts.sort === "new"
        ? "p.created_at DESC"
        : "COALESCE((SELECT MAX(created_at) FROM comments m WHERE m.post_id = p.id), p.created_at) DESC"; // por defecto: actividad reciente
  const page = Math.max(1, opts.page ?? 1);
  const args: (string | number)[] = [viewerId];
  if (opts.categoryId) args.push(opts.categoryId);
  const rows = await db
      .prepare(
        `SELECT ${POST_SELECT} FROM posts p JOIN users u ON u.id = p.user_id LEFT JOIN categories c ON c.id = p.category_id
       ${where} ORDER BY p.pinned DESC, ${order} LIMIT ? OFFSET ?`
      )
      .all(...args, POSTS_PER_PAGE + 1, (page - 1) * POSTS_PER_PAGE) as PostRow[];
  return { posts: rows.slice(0, POSTS_PER_PAGE), hasMore: rows.length > POSTS_PER_PAGE };
}

export async function getPost(viewerId: string, postId: string): Promise<PostRow | undefined> {
  return await db
      .prepare(
        `SELECT ${POST_SELECT} FROM posts p JOIN users u ON u.id = p.user_id LEFT JOIN categories c ON c.id = p.category_id WHERE p.id = ?`
      )
      .get(viewerId, postId) as PostRow | undefined;
}

export type CommentRow = {
  id: string;
  parent_id: string | null;
  body: string;
  created_at: string;
  user_id: string;
  user_name: string;
  user_avatar: string | null;
  user_points: number;
  user_color: string | null;
  user_badge: string | null;
  user_frame: string | null;
  likes: number;
  liked: number;
};

export async function listComments(viewerId: string, postId: string): Promise<CommentRow[]> {
  return await db
      .prepare(
        `SELECT m.id, m.parent_id, m.body, m.created_at, u.id AS user_id, u.name AS user_name, u.avatar AS user_avatar,
         u.name_color AS user_color, u.badge AS user_badge, u.frame AS user_frame,
         ${xpSql("u.id")} AS user_points,
         (SELECT COUNT(*) FROM likes l WHERE l.kind = 'comment' AND l.target_id = m.id) AS likes,
         (SELECT COUNT(*) FROM likes l WHERE l.kind = 'comment' AND l.target_id = m.id AND l.user_id = ?) AS liked
       FROM comments m JOIN users u ON u.id = m.user_id WHERE m.post_id = ? ORDER BY m.created_at LIMIT 1000`
      )
      .all(viewerId, postId) as CommentRow[];
}

/** Avatares de los últimos que comentaron cada publicación (hasta 5 por publicación). Una sola consulta para todas. */
export async function lastCommenters(postIds: string[]): Promise<Record<string, { name: string; avatar: string | null }[]>> {
  const out: Record<string, { name: string; avatar: string | null }[]> = Object.fromEntries(postIds.map((id) => [id, []]));
  if (!postIds.length) return out;
  const rows = (await db
    .prepare(
      `SELECT post_id, name, avatar FROM (
         SELECT m.post_id, u.name, u.avatar,
                ROW_NUMBER() OVER (PARTITION BY m.post_id ORDER BY MAX(m.created_at) DESC) AS k
         FROM comments m JOIN users u ON u.id = m.user_id
         WHERE m.post_id IN (${postIds.map(() => "?").join(", ")})
         GROUP BY m.post_id, u.id
       ) t WHERE k <= 5 ORDER BY post_id, k`,
    )
    .all(...postIds)) as { post_id: string; name: string; avatar: string | null }[];
  for (const r of rows) out[r.post_id].push({ name: r.name, avatar: r.avatar });
  return out;
}

// ---------- Miembros ----------

export type Member = {
  id: string;
  name: string;
  role: string;
  avatar: string | null;
  bio: string | null;
  location: string | null;
  lat: number | null;
  lng: number | null;
  created_at: string;
  last_seen_at: string | null;
  frame: string | null;
  points: number;
};

// Sin email a propósito: los datos de miembros se enseñan a otros miembros. El email solo con memberEmails() (admin).
const MEMBER_SELECT = `u.id, u.name, u.role, u.avatar, u.bio, u.location, u.lat, u.lng, u.created_at, u.last_seen_at, u.frame,
  ${xpSql("u.id")} AS points`;

/** Emails de todos los miembros, solo para la pantalla de administración. */
export async function memberEmails(): Promise<Map<string, string>> {
  const rows = await db.prepare("SELECT id, email FROM users").all() as { id: string; email: string }[];
  return new Map(rows.map((r) => [r.id, r.email]));
}

/** Cómo entra cada miembro (solo para el admin): «libre», o de pago con su plan y estado de Stripe. */
export async function memberBilling(): Promise<Map<string, { access: string; status: string | null; plan: string | null }>> {
  const rows = (await db.prepare("SELECT id, access, sub_status, sub_plan FROM users").all()) as { id: string; access: string; sub_status: string | null; sub_plan: string | null }[];
  return new Map(rows.map((r) => [r.id, { access: r.access, status: r.sub_status, plan: r.sub_plan }]));
}

export async function listMembers(): Promise<Member[]> {
  return await db.prepare(`SELECT ${MEMBER_SELECT} FROM users u ORDER BY u.role = 'admin' DESC, u.created_at`).all() as Member[];
}

export async function getMember(id: string): Promise<Member | undefined> {
  return await db.prepare(`SELECT ${MEMBER_SELECT} FROM users u WHERE u.id = ?`).get(id) as Member | undefined;
}

export function isOnline(lastSeen: string | null): boolean {
  if (!lastSeen) return false;
  return Date.now() - new Date(lastSeen.replace(" ", "T") + "Z").getTime() < 5 * 60 * 1000;
}

export async function communityStats() {
  // Una sola consulta (antes, tres una detrás de otra)
  const r = (await db
    .prepare(
      "SELECT COUNT(*) AS members, COUNT(*) FILTER (WHERE role = 'admin') AS admins, COUNT(*) FILTER (WHERE last_seen_at >= datetime('now', '-5 minutes')) AS online FROM users",
    )
    .get()) as { members: number; admins: number; online: number };
  return { members: Number(r.members), admins: Number(r.admins), online: Number(r.online) };
}

// ---------- Calendario ----------

export type EventRow = {
  id: string;
  title: string;
  description: string;
  starts_at: string;
  duration_min: number;
  link: string | null;
  cover: string | null;
  recurrence: "none" | "weekly";
};

export async function listEvents(): Promise<EventRow[]> {
  return await db
      .prepare("SELECT id, title, description, starts_at, duration_min, link, cover, recurrence FROM events ORDER BY starts_at")
      .all() as EventRow[];
}

// ---------- Notificaciones y búsqueda ----------

export async function unreadNotifications(userId: string): Promise<number> {
  return (await db.prepare("SELECT COUNT(*) AS n FROM notifications WHERE user_id = ? AND read_at IS NULL").get(userId) as { n: number }).n;
}

export type SearchResults = {
  posts: { id: string; title: string; body: string; user_name: string; created_at: string }[];
  courses: { id: string; title: string; description: string; cover: string | null }[];
  lessons: { id: string; title: string; course_id: string; course_title: string }[];
  members: { id: string; name: string; avatar: string | null; bio: string | null; points: number }[];
};

/** Búsqueda sencilla (contiene el texto, sin distinguir mayúsculas). */
export async function search(q: string, isAdmin: boolean): Promise<SearchResults> {
  const like = `%${q.replace(/[\\%_]/g, (m) => "\\" + m)}%`;
  const pub = isAdmin ? "" : "AND c.published = 1 AND c.access != 'private'";
  // Las cuatro búsquedas a la vez (antes, una detrás de otra)
  const [posts, courses, lessons, members] = await Promise.all([
    db
            .prepare(
              `SELECT p.id, p.title, p.body, u.name AS user_name, p.created_at FROM posts p JOIN users u ON u.id = p.user_id
         WHERE p.title ILIKE ?1 ESCAPE '\\' OR p.body ILIKE ?1 ESCAPE '\\' ORDER BY p.created_at DESC LIMIT 20`
            )
            .all(like) as Promise<SearchResults["posts"]>,
    db
          .prepare(
            `SELECT c.id, c.title, c.description, c.cover FROM courses c
         WHERE (c.title ILIKE ?1 ESCAPE '\\' OR c.description ILIKE ?1 ESCAPE '\\') ${pub} ORDER BY c.position LIMIT 12`
          )
          .all(like) as Promise<SearchResults["courses"]>,
    db
          .prepare(
            `SELECT l.id, l.title, l.course_id, c.title AS course_title FROM lessons l JOIN courses c ON c.id = l.course_id
         WHERE (l.title ILIKE ?1 ESCAPE '\\' OR (l.content ILIKE ?1 ESCAPE '\\' ${isAdmin ? "" : "AND c.access = 'open'"})) ${isAdmin ? "" : "AND l.published = 1"} ${pub}
         ORDER BY c.position, l.position LIMIT 20`
          )
          .all(like) as Promise<SearchResults["lessons"]>,
    db
          .prepare(
            `SELECT u.id, u.name, u.avatar, u.bio, ${xpSql("u.id")} AS points FROM users u
         WHERE u.name ILIKE ?1 ESCAPE '\\' OR u.bio ILIKE ?1 ESCAPE '\\' OR u.location ILIKE ?1 ESCAPE '\\' LIMIT 12`
          )
          .all(like) as Promise<SearchResults["members"]>,
  ]);
  return { posts, courses, lessons, members };
}
