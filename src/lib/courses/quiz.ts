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

/** Tras suspender, hay que esperar esto para repetir (tiempo de repasar la lección; y así no se aprueba probando). */
export const RETRY_MS = 3 * 60_000;

export type Try = { answers: Record<string, number>; failed_at: string | null };
const utc = (t: string) => Date.parse(t.replace(" ", "T") + "Z");
export const waitLeft = (t: Try | undefined) => (t?.failed_at ? Math.max(0, utc(t.failed_at) + RETRY_MS - Date.now()) : 0);
export async function getTry(userId: string, lessonId: string): Promise<Try | undefined> {
  const r = (await db.prepare("SELECT answers, failed_at FROM quiz_try WHERE user_id = ? AND lesson_id = ?").get(userId, lessonId)) as
    | { answers: string; failed_at: string | null }
    | undefined;
  return r && { answers: JSON.parse(r.answers || "{}"), failed_at: r.failed_at };
}

/** Lo que ya había contestado en este intento (recargó a media prueba o vuelve otro día): qué preguntas y si las acertó. */
export async function quizResume(userId: string, lessonId: string): Promise<Record<string, boolean>> {
  const [t, quiz] = await Promise.all([getTry(userId, lessonId), getQuiz(lessonId)]);
  if (!t || waitLeft(t) > 0) return {};
  return Object.fromEntries(quiz.filter((q) => q.id in t.answers).map((q) => [q.id, t.answers[q.id] === q.correct]));
}

/** Cuánto le falta para poder repetir el test (0 si ya puede). */
export async function quizWait(userId: string, lessonId: string) {
  return waitLeft(await getTry(userId, lessonId));
}

