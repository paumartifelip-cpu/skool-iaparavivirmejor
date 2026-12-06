"use server";

import { revalidatePath } from "next/cache";
import { lessonCourseFor } from "@/lib/auth/access";
import { limit } from "@/lib/auth/rate-limit";
import { requireAdmin, requireUser } from "@/lib/auth/auth";
import { db, newId, tx } from "@/lib/core/db";
import { audit } from "@/lib/auth/audit";
import { guard, UserError } from "@/lib/core/errors";
import { tryHoloCard } from "@/lib/rewards/holo";
import { getQuiz, QUIZ_PASS, XP_PASS, XP_PERFECT, type QuizQuestion } from "@/lib/courses/quiz";

const clip = (s: string, max: number) => String(s ?? "").trim().slice(0, max);

async function saveQuizImpl(lessonId: string, questions: Omit<QuizQuestion, "id">[]) {
  const admin = await requireAdmin();
  await audit(admin.id, "admin:saveQuiz", lessonId);
  const lesson = await db.prepare("SELECT course_id FROM lessons WHERE id = ?").get(lessonId) as { course_id: string } | undefined;
  if (!lesson) throw new UserError("La lección ya no existe.");
  if (questions.length > 30) throw new UserError("Como mucho 30 preguntas por lección.");
  const clean = questions.map((q, i) => {
    const options = q.options.map((o) => clip(o, 200)).filter(Boolean);
    const question = clip(q.question, 500);
    if (!question) throw new UserError(`A la pregunta ${i + 1} le falta el enunciado.`);
    if (options.length < 2 || options.length > 4) throw new UserError(`La pregunta ${i + 1} necesita entre 2 y 4 respuestas.`);
    if (!(q.correct >= 0 && q.correct < options.length)) throw new UserError(`Marca la respuesta correcta de la pregunta ${i + 1}.`);
    return { question, options, correct: q.correct, explanation: clip(q.explanation, 1000) };
  });
  await tx(async () => {
    await db.prepare("DELETE FROM quiz_questions WHERE lesson_id = ?").run(lessonId);
    const ins = db.prepare(
      "INSERT INTO quiz_questions (id, lesson_id, position, question, options, correct, explanation) VALUES (?, ?, ?, ?, ?, ?, ?)"
    );
    for (const [i, q] of clean.entries()) await ins.run(newId(), lessonId, i, q.question, JSON.stringify(q.options), q.correct, q.explanation);
  });
  revalidatePath(`/classroom/${lesson.course_id}`);
}

/** Corrige una respuesta (para dar feedback al momento). */
async function checkAnswerImpl(questionId: string, choice: number) {
  const user = await requireUser();
  const q = await db.prepare("SELECT correct, explanation, lesson_id FROM quiz_questions WHERE id = ?").get(questionId) as
    | { correct: number; explanation: string; lesson_id: string }
    | undefined;
  await limit(user, "quiz");
  if (!q || !await lessonCourseFor(user, q.lesson_id)) throw new UserError("Esta pregunta ya no existe. Recarga la página.");
  return { correct: q.correct === choice, correctIndex: q.correct, explanation: q.explanation };
}

/** Corrige el test entero, guarda el mejor resultado y da el XP (solo una vez). */
async function submitQuizImpl(lessonId: string, answers: Record<string, number>) {
  const user = await requireUser();
  const courseId = await lessonCourseFor(user, lessonId);
  if (!courseId) throw new UserError("Esta lección no está disponible.");
  await limit(user, "quiz");
  const quiz = await getQuiz(lessonId);
  if (!quiz.length) throw new UserError("Esta lección no tiene test.");
  const score = quiz.filter((q) => answers[q.id] === q.correct).length;
  const total = quiz.length;
  const passed = score / total >= QUIZ_PASS;
  const perfect = score === total;
  const prev = await db.prepare("SELECT best_score, xp FROM quiz_results WHERE user_id = ? AND lesson_id = ?").get(user.id, lessonId) as
    | { best_score: number; xp: number }
    | undefined;
  const xpNow = (passed ? XP_PASS : 0) + (perfect ? XP_PERFECT : 0);
  const xp = Math.max(prev?.xp ?? 0, xpNow);
  const gained = xp - (prev?.xp ?? 0);
  if (prev) {
    await db.prepare(
            `UPDATE quiz_results SET best_score = GREATEST(best_score, ?), total = ?, attempts = attempts + 1, xp = ?,
         updated_at = CASE WHEN ? > 0 THEN datetime('now') ELSE updated_at END
       WHERE user_id = ? AND lesson_id = ?`
          ).run(score, total, xp, gained, user.id, lessonId);
  } else {
    await db.prepare("INSERT INTO quiz_results (user_id, lesson_id, best_score, total, xp) VALUES (?, ?, ?, ?, ?)").run(
            user.id, lessonId, score, total, xp
          );
  }
  // Al aprobar el último test del curso (con el curso ya terminado), su cromo se vuelve holográfico.
  const holo = passed ? await tryHoloCard(user.id, courseId) : null;
  revalidatePath("/", "layout");
  return { score, total, passed, perfect, gained, holo };
}

export async function saveQuiz(...args: Parameters<typeof saveQuizImpl>) {
  return guard(saveQuizImpl, args);
}
export async function checkAnswer(...args: Parameters<typeof checkAnswerImpl>) {
  return guard(checkAnswerImpl, args);
}
export async function submitQuiz(...args: Parameters<typeof submitQuizImpl>) {
  return guard(submitQuizImpl, args);
}
