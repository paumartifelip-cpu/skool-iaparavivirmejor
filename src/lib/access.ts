import "server-only";
import type { User } from "./auth";
import { db } from "./db";
import { levelOf } from "./social";

/**
 * ¿Puede este usuario abrir la lección? Devuelve el id de su curso o null.
 * Un miembro solo puede con lecciones publicadas de cursos publicados, no privados y de su nivel.
 * Todas las acciones que tocan una lección (completar, tests) pasan por aquí.
 */
export function lessonCourseFor(user: Pick<User, "id" | "role">, lessonId: string): string | null {
  if (typeof lessonId !== "string" || lessonId.length > 64) return null;
  const r = db
    .prepare(
      `SELECT l.course_id, l.published AS lp, c.published AS cp, c.access, c.min_level
       FROM lessons l JOIN courses c ON c.id = l.course_id WHERE l.id = ?`
    )
    .get(lessonId) as { course_id: string; lp: number; cp: number; access: string; min_level: number } | undefined;
  if (!r) return null;
  if (user.role === "admin") return r.course_id;
  if (!r.lp || !r.cp || r.access === "private") return null;
  if (r.access === "level" && levelOf(user.id) < r.min_level) return null;
  return r.course_id;
}

/** ¿Puede este usuario ver el curso en el listado (publicado y no privado)? */
export function courseVisibleTo(user: Pick<User, "role">, courseId: string): boolean {
  if (typeof courseId !== "string" || courseId.length > 64) return false;
  const r = db.prepare("SELECT published, access FROM courses WHERE id = ?").get(courseId) as
    | { published: number; access: string }
    | undefined;
  if (!r) return false;
  return user.role === "admin" || (r.published === 1 && r.access !== "private");
}
