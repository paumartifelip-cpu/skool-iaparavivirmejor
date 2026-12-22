import "server-only";
import type { User } from "@/lib/auth/auth";
import { db } from "@/lib/core/db";
import { levelOf } from "@/lib/community/social";

/**
 * ¿Puede este usuario abrir la lección? Devuelve el id de su curso o null.
 * Un miembro solo puede con lecciones publicadas de cursos publicados, no privados y de su nivel.
 * Todas las acciones que tocan una lección (completar, tests) pasan por aquí.
 */
export async function lessonCourseFor(user: Pick<User, "id" | "role">, lessonId: string): Promise<string | null> {
  if (typeof lessonId !== "string" || lessonId.length > 64) return null;
  const r = await db
      .prepare(
        `SELECT l.course_id, l.published AS lp, c.published AS cp, c.access, c.min_level, c.unlock_days, c.after_course, c.premiere_at
       FROM lessons l JOIN courses c ON c.id = l.course_id WHERE l.id = ?`
      )
      .get(lessonId) as { course_id: string; lp: number; cp: number; access: string; min_level: number; unlock_days: number; after_course: string | null; premiere_at: string | null } | undefined;
  if (!r) return null;
  if (user.role === "admin") return r.course_id;
  if (!r.lp || !r.cp) return null;
  if (await courseLocked(user, r)) return null;
  return r.course_id;
}

/** Días que lleva en la comunidad (desde que se creó su cuenta). */
export async function daysIn(userId: string): Promise<number> {
  const r = await db.prepare("SELECT created_at FROM users WHERE id = ?").get(userId) as { created_at: string } | undefined;
  if (!r) return 0;
  const t = Date.parse(r.created_at.replace(" ", "T") + (r.created_at.endsWith("Z") ? "" : "Z"));
  return Math.max(0, Math.floor((Date.now() - t) / 864e5));
}

/**
 * ¿Ha terminado todas las lecciones publicadas de este curso? También cuenta si ya lo terminó en su día (tiene su
 * certificado): si después se añade una lección nueva, no se le vuelve a cerrar el curso que venía detrás.
 */
export async function courseFinished(userId: string, courseId: string): Promise<boolean> {
  const r = await db
      .prepare(
        `SELECT (SELECT COUNT(*) FROM lessons WHERE course_id = ? AND published = 1) AS total,
         (SELECT COUNT(*) FROM lesson_progress p JOIN lessons l ON l.id = p.lesson_id WHERE l.course_id = ? AND l.published = 1 AND p.user_id = ?) AS done,
         EXISTS (SELECT 1 FROM user_cards u JOIN cards k ON k.id = u.card_id WHERE u.user_id = ? AND k.course_id = ? AND u.earned_at IS NOT NULL) AS earned`
      )
      .get(courseId, courseId, userId, userId, courseId) as { total: number; done: number; earned: boolean };
  return r.earned || (r.total > 0 && r.done >= r.total);
}

/** ¿Está cerrado este curso para este usuario? Privado, por nivel, por tiempo, tras otro curso o por estreno. Los administradores lo ven todo. */
export async function courseLocked(
  user: Pick<User, "id" | "role">,
  c: { access: string; min_level: number; unlock_days?: number | null; after_course?: string | null; premiere_at?: string | null }
): Promise<boolean> {
  if (user.role === "admin") return false;
  if (c.access === "private") return true;
  if (c.access === "level") return await levelOf(user.id) < c.min_level;
  if (c.access === "time") return await daysIn(user.id) < (c.unlock_days ?? 0);
  if (c.access === "after") return !!c.after_course && !await courseFinished(user.id, c.after_course);
  if (c.access === "date") {
    const t = c.premiere_at ? Date.parse(c.premiere_at) : NaN;
    return !Number.isNaN(t) && Date.now() < t;
  }
  return false;
}

/** ¿Puede este usuario ver el curso en el listado (publicado y no privado)? */
export async function courseVisibleTo(user: Pick<User, "role">, courseId: string): Promise<boolean> {
  if (typeof courseId !== "string" || courseId.length > 64) return false;
  const r = await db.prepare("SELECT published, access FROM courses WHERE id = ?").get(courseId) as
    | { published: number; access: string }
    | undefined;
  if (!r) return false;
  return user.role === "admin" || (r.published === 1 && r.access !== "private");
}
