import "server-only";
import { db } from "@/lib/core/db";

/**
 * Algunas lecciones están copiadas en dos cursos (igual que en Skool: los Lunes de Skool en El Gran Baúl,
 * los cuentos de Colorín Colorado, San Google Bendito en El Laboratorio…). Son la misma lección si tienen
 * el mismo vídeo o, si no tienen vídeo, el mismo título.
 */
export const LESSON_KEY = (l: string) => `COALESCE(NULLIF(${l}.video_url, ''), lower(trim(${l}.title)))`;

/** Las otras copias publicadas de esta lección (sin ella misma). */
export async function copiesOf(lessonId: string) {
  return (await db
    .prepare(
      `SELECT o.id, o.course_id FROM lessons me JOIN lessons o ON o.id <> me.id AND o.published = 1
         AND ${LESSON_KEY("o")} = ${LESSON_KEY("me")}
       WHERE me.id = ?`
    )
    .all(lessonId)) as { id: string; course_id: string }[];
}

/** Lecciones distintas que ha hecho (las copias cuentan una vez). `extra` filtra con la tabla p (lesson_progress). */
export const distinctLessonsSql = (who: string, extra = "") =>
  `(SELECT COUNT(DISTINCT ${LESSON_KEY("l")}) FROM lesson_progress p JOIN lessons l ON l.id = p.lesson_id WHERE p.user_id = ${who}${extra})`;
