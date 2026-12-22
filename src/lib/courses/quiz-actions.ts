"use server";

import { revalidatePath } from "next/cache";
import { lessonCourseFor } from "@/lib/auth/access";
import { limit } from "@/lib/auth/rate-limit";
import { requireAdmin, requireUser } from "@/lib/auth/auth";
import { db, newId, tx } from "@/lib/core/db";
import { audit } from "@/lib/auth/audit";
import { guard, UserError } from "@/lib/core/errors";
import { getQuiz, getTry, QUIZ_PASS, RETRY_MS, waitLeft, XP_PASS, XP_PERFECT, type QuizQuestion } from "@/lib/courses/quiz";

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

/**
 * Corrige una respuesta (para dar feedback al momento). El intento lo guarda el servidor: cada pregunta se
 * contesta una sola vez por intento, y si fallas no se dice cuál era la buena (si no, se aprobaba probando).
 */
async function checkAnswerImpl(questionId: string, choice: number) {
  const user = await requireUser();
  const q = await db.prepare("SELECT correct, explanation, lesson_id FROM quiz_questions WHERE id = ?").get(String(questionId)) as
    | { correct: number; explanation: string; lesson_id: string }
    | undefined;
  await limit(user, "quiz");
  if (!q || !await lessonCourseFor(user, q.lesson_id)) throw new UserError("Esta pregunta ya no existe. Recarga la página.");
  if (!Number.isInteger(choice) || choice < 0 || choice > 3) throw new UserError("Elige una de las respuestas.");
  let picked = choice;
  await tx(async () => {
    const t = await getTry(user.id, q.lesson_id);
    const wait = waitLeft(t);
    if (wait > 0) throw new UserError(`Repasa la lección: podrás repetir el test en ${Math.ceil(wait / 60_000)} min.`);
    const answers = t?.answers ?? {};
    if (questionId in answers) picked = answers[questionId];
    else answers[questionId] = choice;
    await db
      .prepare(
        `INSERT INTO quiz_try (user_id, lesson_id, answers, failed_at) VALUES (?, ?, ?, NULL)
         ON CONFLICT (user_id, lesson_id) DO UPDATE SET answers = EXCLUDED.answers, failed_at = NULL`
      )
      .run(user.id, q.lesson_id, JSON.stringify(answers));
  }, "u:" + user.id);
  const correct = q.correct === picked;
  return { correct, choice: picked, correctIndex: correct ? q.correct : null, explanation: correct ? q.explanation : "" };
}

/** Corrige el test entero con lo que ha contestado (guardado en el servidor), guarda la mejor nota y da el XP (solo una vez). */
async function submitQuizImpl(lessonId: string) {
  const user = await requireUser();
  const courseId = await lessonCourseFor(user, lessonId);
  if (!courseId) throw new UserError("Esta lección no está disponible.");
  await limit(user, "quiz");
  const quiz = await getQuiz(lessonId);
  if (!quiz.length) throw new UserError("Esta lección no tiene test.");
  let out = { score: 0, total: quiz.length, passed: false, perfect: false, gained: 0 };
  await tx(async () => {
    const t = await getTry(user.id, lessonId);
    if (!t || !Object.keys(t.answers).length) {
      // Ya se corrigió, pero la nota no llegó al alumno (se cortó la conexión a la vuelta) y lo reintenta
      const r = await db.prepare("SELECT best_score, total FROM quiz_results WHERE user_id = ? AND lesson_id = ?").get(user.id, lessonId) as
        | { best_score: number; total: number }
        | undefined;
      const passed = !!r && !t?.failed_at && r.best_score / r.total >= QUIZ_PASS - 1e-9;
      if (r && passed) return void (out = { score: r.best_score, total: r.total, passed, perfect: r.best_score === r.total, gained: 0 });
      throw new UserError(waitLeft(t) > 0 ? "Este intento ya se ha corregido y no llegaste. Recarga la página para ver cuándo puedes repetirlo." : "Empieza el test otra vez: no hay respuestas guardadas.");
    }
    const score = quiz.filter((q) => t.answers[q.id] === q.correct).length;
    const total = quiz.length;
    const passed = score / total >= QUIZ_PASS - 1e-9;
    const perfect = score === total;
    const prev = await db.prepare("SELECT best_score, total, xp FROM quiz_results WHERE user_id = ? AND lesson_id = ?").get(user.id, lessonId) as
      | { best_score: number; total: number; xp: number }
      | undefined;
    const xpNow = (passed ? XP_PASS : 0) + (perfect ? XP_PERFECT : 0);
    const xp = Math.max(prev?.xp ?? 0, xpNow);
    const gained = xp - (prev?.xp ?? 0);
    // Si el test ha cambiado de tamaño, la nota vieja no vale para el nuevo
    await db
      .prepare(
        `INSERT INTO quiz_results (user_id, lesson_id, best_score, total, xp) VALUES (?, ?, ?, ?, ?)
         ON CONFLICT (user_id, lesson_id) DO UPDATE SET
           best_score = CASE WHEN quiz_results.total <> EXCLUDED.total THEN EXCLUDED.best_score ELSE GREATEST(quiz_results.best_score, EXCLUDED.best_score) END,
           total = EXCLUDED.total, attempts = quiz_results.attempts + 1, xp = GREATEST(quiz_results.xp, EXCLUDED.xp),
           updated_at = CASE WHEN ? > 0 OR ? = 1 THEN datetime('now') ELSE quiz_results.updated_at END`
      )
      .run(user.id, lessonId, score, total, xp, gained, passed ? 1 : 0);
    // Nuevo intento: respuestas a cero; si ha suspendido, a repasar un rato
    await db.prepare("UPDATE quiz_try SET answers = '{}', failed_at = CASE WHEN ? = 1 THEN NULL ELSE datetime('now') END WHERE user_id = ? AND lesson_id = ?").run(passed ? 1 : 0, user.id, lessonId);
    out = { score, total, passed, perfect, gained };
  }, "u:" + user.id);
  revalidatePath("/", "layout");
  return { ...out, retryMs: out.passed ? 0 : RETRY_MS };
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
