import "server-only";
import { db } from "@/lib/core/db";
import { QUIZ_PASS, XP_PASS, XP_PERFECT } from "@/lib/rewards/earn-rules";
export { QUIZ_PASS, XP_PASS, XP_PERFECT };

export type QuizQuestion = { id: string; question: string; options: string[]; correct: number; explanation: string };
/** Lo que ve el alumno: sin la respuesta correcta. */
export type PublicQuestion = { id: string; question: string; options: string[] };
export type QuizResult = { best_score: number; total: number; attempts: number; xp: number };


export async function getQuiz(lessonId: string): Promise<QuizQuestion[]> {
  return (
    await db.prepare("SELECT id, question, options, correct, explanation FROM quiz_questions WHERE lesson_id = ? ORDER BY position, id").all(lessonId) as (Omit<
      QuizQuestion,
      "options"
    > & { options: string })[]
  ).map((q) => ({ ...q, options: JSON.parse(q.options) as string[] }));
}

export async function publicQuiz(lessonId: string): Promise<PublicQuestion[]> {
  return (await getQuiz(lessonId)).map(({ id, question, options }) => ({ id, question, options }));
}

export async function getQuizResult(userId: string, lessonId: string): Promise<QuizResult | null> {
  return (
    (await db.prepare("SELECT best_score, total, attempts, xp FROM quiz_results WHERE user_id = ? AND lesson_id = ?").get(userId, lessonId) as
      | QuizResult
      | undefined) ?? null
  );
}
