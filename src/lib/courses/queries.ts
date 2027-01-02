import "server-only";
import { db } from "@/lib/core/db";
import { cached } from "@/lib/core/memo";

export type Community = {
  name: string;
  avatar: string | null;
  description: string | null;
  about_html: string;
  about_media: string | null;
  price_text: string;
  level_names: string | null;
};

export type CourseCard = {
  id: string;
  title: string;
  formal_title: string | null;
  shelf: string | null;
  description: string;
  cover: string | null;
  position: number;
  published: number;
  access: "open" | "level" | "time" | "after" | "date" | "private" | "muestra";
  min_level: number;
  /** Con acceso «time»: días desde que entró en la comunidad. */
  unlock_days: number;
  /** 1 = hay que acabar cada lección para abrir la siguiente. */
  sequential: number;
  difficulty: number;
  /** Con acceso «after»: el curso que hay que terminar antes (y su título). */
  after_course: string | null;
  after_title: string | null;
  /** Con acceso «date»: cuándo se estrena (ISO). */
  premiere_at: string | null;
  badge: string | null;
  bonus_coins: number;
  total: number;
  done: number;
  /** Cuándo hizo su última lección aquí. */
  last_at: string | null;
  card_name: string | null;
  card_ability: string | null;
  card_image: string | null;
  card_focus: number | null;
  card_rarity: string | null;
  card_active: number | null;
};

export type Lesson = {
  id: string;
  course_id: string;
  module_id: string;
  title: string;
  position: number;
  video_url: string | null;
  content: string;
  published: number;
};

export type Module = { id: string; course_id: string; title: string; position: number; lessons: Lesson[] };

/** Sale en todas las páginas y casi nunca cambia: se guarda 30 s (al editarla se olvida al momento). */
export async function getCommunity(): Promise<Community> {
  const c = await cached(
    "community",
    30_000,
    async () =>
      (await db
        .prepare("SELECT name, avatar, description, about_html, about_media, price_text, level_names FROM community WHERE id = 1")
        .get()) as Community,
    ["community"],
  );
  return { ...c };
}

export async function listCourses(userId: string, isAdmin: boolean): Promise<CourseCard[]> {
  return await db
      .prepare(
        `SELECT c.id, c.title, c.formal_title, c.shelf, c.description, c.cover, c.position, c.published, c.access, c.min_level, c.unlock_days, c.sequential, c.difficulty,
        c.after_course, (SELECT a.title FROM courses a WHERE a.id = c.after_course) AS after_title, c.premiere_at, c.badge, c.bonus_coins,
        k.name AS card_name, k.ability AS card_ability, k.image AS card_image, k.focus AS card_focus, k.rarity AS card_rarity, k.active AS card_active,
        (SELECT COUNT(*) FROM lessons l WHERE l.course_id = c.id AND l.published = 1) AS total,
        (SELECT COUNT(*) FROM lesson_progress p JOIN lessons l ON l.id = p.lesson_id
           WHERE l.course_id = c.id AND l.published = 1 AND p.user_id = ?) AS done,
        (SELECT MAX(p.completed_at) FROM lesson_progress p JOIN lessons l ON l.id = p.lesson_id WHERE l.course_id = c.id AND p.user_id = ?) AS last_at
       FROM courses c
       LEFT JOIN cards k ON k.course_id = c.id
       ${isAdmin ? "" : "WHERE c.published = 1"}
       ORDER BY c.position, c.created_at`
      )
      .all(userId, userId) as CourseCard[];
}

export async function getCourse(courseId: string) {
  return await db
      .prepare(
        `SELECT id, title, formal_title, description, cover, published, access, min_level, unlock_days, sequential, difficulty,
        after_course, (SELECT a.title FROM courses a WHERE a.id = c.after_course) AS after_title, premiere_at, badge, bonus_coins
       FROM courses c WHERE id = ?`
      )
      .get(courseId) as
    | Pick<CourseCard, "id" | "title" | "formal_title" | "description" | "cover" | "published" | "access" | "min_level" | "unlock_days" | "sequential" | "difficulty" | "after_course" | "after_title" | "premiere_at" | "badge" | "bonus_coins">
    | undefined;
}

export async function getCourseTree(courseId: string, isAdmin: boolean): Promise<Module[]> {
  // Módulos y lecciones a la vez.
  const [modules, lessons] = await Promise.all([
    db
      .prepare("SELECT id, course_id, title, position FROM modules WHERE course_id = ? ORDER BY position, id")
      .all(courseId) as Promise<Omit<Module, "lessons">[]>,
    db
      .prepare(
        `SELECT id, course_id, module_id, title, position, video_url, content, published
       FROM lessons WHERE course_id = ? ${isAdmin ? "" : "AND published = 1"} ORDER BY position, id`
      )
      .all(courseId) as Promise<Lesson[]>,
  ]);
  const tree = modules.map((m) => ({ ...m, lessons: lessons.filter((l) => l.module_id === m.id) }));
  // Un bloque con todas sus lecciones en borrador no se enseña vacío a los alumnos
  return isAdmin ? tree : tree.filter((m) => m.lessons.length);
}

export async function getCompletedLessonIds(userId: string, courseId: string): Promise<string[]> {
  return (
    await db
            .prepare(
              `SELECT p.lesson_id FROM lesson_progress p JOIN lessons l ON l.id = p.lesson_id
         WHERE p.user_id = ? AND l.course_id = ?`
            )
            .all(userId, courseId) as { lesson_id: string }[]
  ).map((r) => r.lesson_id);
}

export type CinemaExtra = {
  lastAt: string | null;
  popular: number;
  newLessons: number;
  nextLesson: string | null;
  nextTitle: string | null;
  nextVideo: string | null;
  /** Vídeo del primer episodio, para el avance de la portada si ya no queda ninguno por ver. */
  firstVideo: string | null;
  inList: number;
};

export type NewEpisode = { id: string; title: string; video_url: string | null; created_at: string; course_id: string; course_title: string; cover: string | null };

/** Últimos episodios publicados (lecciones de los últimos 14 días), para la fila «Episodios nuevos» de la vista Cine. */
export async function latestEpisodes(limit = 24): Promise<NewEpisode[]> {
  return await db
      .prepare(
        `SELECT l.id, l.title, l.video_url, l.created_at, c.id AS course_id, c.title AS course_title, c.cover
         FROM lessons l JOIN courses c ON c.id = l.course_id JOIN modules m ON m.id = l.module_id
        WHERE l.published = 1 AND c.published = 1 AND l.created_at >= datetime('now', '-14 days')
        ORDER BY sqldate(l.created_at) DESC, c.position, m.position, l.position LIMIT ?`
      )
      .all(limit) as NewEpisode[];
}

/** Datos extra para la vista Cine: última vez que viste cada curso, popularidad, episodios nuevos y siguiente lección. */
export async function cinemaExtras(userId: string): Promise<Record<string, CinemaExtra>> {
  // Una sola pasada por las lecciones (02-01-2027): antes se preguntaban seis cosas por cada curso, una a una, y tardaba 6 veces más.
  // Empieza por SELECT (y no por WITH) para que db.ts sepa que solo lee.
  const rows = await db
      .prepare(
        `SELECT * FROM (WITH l AS MATERIALIZED (
          SELECT l.id, l.course_id, l.title, l.video_url, l.published, l.created_at, m.position AS mp, l.position AS lp, p.completed_at AS mine
            FROM lessons l JOIN modules m ON m.id = l.module_id LEFT JOIN lesson_progress p ON p.lesson_id = l.id AND p.user_id = ?),
        a AS (SELECT course_id, MAX(mine) AS last, COUNT(*) FILTER (WHERE published = 1 AND created_at >= datetime('now', '-14 days')) AS fresh FROM l GROUP BY course_id),
        n AS (SELECT DISTINCT ON (course_id) course_id, id, title, video_url FROM l WHERE published = 1 AND mine IS NULL ORDER BY course_id, mp, lp),
        f AS (SELECT DISTINCT ON (course_id) course_id, video_url FROM l WHERE published = 1 AND video_url <> '' ORDER BY course_id, mp, lp),
        o AS (SELECT l.course_id, COUNT(DISTINCT p.user_id) AS users FROM lesson_progress p JOIN lessons l ON l.id = p.lesson_id WHERE p.completed_at >= datetime('now', '-30 days') GROUP BY l.course_id)
        SELECT c.id, a.last AS lastAt, COALESCE(o.users, 0) AS popular, COALESCE(a.fresh, 0) AS newLessons, n.id AS nextLesson, n.title AS nextTitle, n.video_url AS nextVideo, f.video_url AS firstVideo,
               EXISTS (SELECT 1 FROM watchlist w WHERE w.course_id = c.id AND w.user_id = ?) AS inList
          FROM courses c LEFT JOIN a ON a.course_id = c.id LEFT JOIN n ON n.course_id = c.id LEFT JOIN f ON f.course_id = c.id LEFT JOIN o ON o.course_id = c.id) x`
      )
      .all(userId, userId) as ({ id: string } & CinemaExtra)[];
  const out = rows.map(({ id, ...rest }): [string, CinemaExtra] => [id, rest]);
  return Object.fromEntries(out);
}
