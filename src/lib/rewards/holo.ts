import "server-only";
import { db } from "@/lib/core/db";
import { QUIZ_PASS } from "@/lib/courses/quiz";

/** XP extra al hacer holográfico un cromo (se suma en la vista xp_events de db.ts). */
export const XP_HOLO = 15;

/** ¿Hay algún test en la escuela? Si no, no se habla de tests ni de subir a Oro con ellos. */
export const schoolHasTests = async () => !!(await db.prepare("SELECT 1 FROM quiz_questions LIMIT 1").get());

export type TestStatus = { tests: number; passed: number };

/** Cuántas lecciones publicadas del curso tienen test y cuántas ha aprobado el usuario (≥ 70 %). */
export async function courseTestStatus(userId: string, courseId: string): Promise<TestStatus> {
  return await db
      .prepare(
        `SELECT COUNT(*) AS tests,
         COALESCE(SUM(CASE WHEN r.total > 0 AND r.best_score * 1.0 / r.total >= ? THEN 1 ELSE 0 END), 0) AS passed
       FROM lessons l
       LEFT JOIN quiz_results r ON r.lesson_id = l.id AND r.user_id = ?
       WHERE l.course_id = ? AND l.published = 1
         AND EXISTS (SELECT 1 FROM quiz_questions q WHERE q.lesson_id = l.id)`
      )
      .get(QUIZ_PASS, userId, courseId) as TestStatus;
}

/** Estado de los tests de todos los cursos para un usuario (para el álbum). */
export async function allTestStatus(userId: string): Promise<Record<string, TestStatus>> {
  const rows = await db
      .prepare(
        `SELECT l.course_id, COUNT(*) AS tests,
         COALESCE(SUM(CASE WHEN r.total > 0 AND r.best_score * 1.0 / r.total >= ? THEN 1 ELSE 0 END), 0) AS passed
       FROM lessons l
       LEFT JOIN quiz_results r ON r.lesson_id = l.id AND r.user_id = ?
       WHERE l.published = 1 AND EXISTS (SELECT 1 FROM quiz_questions q WHERE q.lesson_id = l.id)
       GROUP BY l.course_id`
      )
      .all(QUIZ_PASS, userId) as (TestStatus & { course_id: string })[];
  return Object.fromEntries(rows.map(({ course_id, ...s }) => [course_id, s]));
}

export type HoloResult = { name: string; ability: string } | null;

/**
 * Hace holográfico el cromo del curso si el usuario ya lo tiene (terminó el curso) y ha aprobado todos sus tests.
 * Solo una vez: devuelve el cromo si acaba de hacerse holográfico, o null.
 */
export async function tryHoloCard(userId: string, courseId: string): Promise<HoloResult> {
  const card = await db
      .prepare(
        `SELECT u.id, u.holo_at, k.name, k.ability FROM user_cards u JOIN cards k ON k.id = u.card_id
       WHERE u.user_id = ? AND k.course_id = ?`
      )
      .get(userId, courseId) as { id: string; holo_at: string | null; name: string; ability: string } | undefined;
  if (!card || card.holo_at) return null;
  const t = await courseTestStatus(userId, courseId);
  if (!t.tests || t.passed < t.tests) return null;
  // Escalera Normal → Oro → Icono: aprobar todos los tests del curso sube su personaje a Oro
  await db.prepare(
        "UPDATE user_cards SET holo_at = datetime('now'), level = GREATEST(level, 3), version = CASE WHEN version = 'normal' THEN 'oro' ELSE version END WHERE id = ? AND holo_at IS NULL",
      ).run(card.id);
  return { name: card.name, ability: card.ability };
}
