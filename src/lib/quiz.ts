import "server-only";
import { db } from "./db";

export type QuizQuestion = { id: string; question: string; options: string[]; correct: number; explanation: string };
/** Lo que ve el alumno: sin la respuesta correcta. */
export type PublicQuestion = { id: string; question: string; options: string[] };
export type QuizResult = { best_score: number; total: number; attempts: number; xp: number };

export const QUIZ_PASS = 0.7;
export const XP_PASS = 3;
export const XP_PERFECT = 3;

export function getQuiz(lessonId: string): QuizQuestion[] {
  return (
    db.prepare("SELECT id, question, options, correct, explanation FROM quiz_questions WHERE lesson_id = ? ORDER BY position, rowid").all(lessonId) as (Omit<
      QuizQuestion,
      "options"
    > & { options: string })[]
  ).map((q) => ({ ...q, options: JSON.parse(q.options) as string[] }));
}

export function publicQuiz(lessonId: string): PublicQuestion[] {
  return getQuiz(lessonId).map(({ id, question, options }) => ({ id, question, options }));
}

export function getQuizResult(userId: string, lessonId: string): QuizResult | null {
  return (
    (db.prepare("SELECT best_score, total, attempts, xp FROM quiz_results WHERE user_id = ? AND lesson_id = ?").get(userId, lessonId) as
      | QuizResult
      | undefined) ?? null
  );
}
