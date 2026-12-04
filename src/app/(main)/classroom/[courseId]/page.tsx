import Link from "next/link";
import { notFound } from "next/navigation";
import CourseSidebar from "@/components/CourseSidebar";
import LessonInlineEditor from "@/components/LessonInlineEditor";
import LessonQuiz from "@/components/LessonQuiz";
import LessonView from "@/components/LessonView";
import QuizEditor from "@/components/QuizEditor";
import { getQuiz, getQuizResult, publicQuiz } from "@/lib/quiz";
import { goalOf, routeFor, routeSteps } from "@/lib/first-route";
import { CELEBRATIONS } from "@/lib/card-designs";
import { equipped } from "@/lib/market";
import { ArrowLeftIcon } from "@/components/icons";
import { requireUser } from "@/lib/auth";
import { getCompletedLessonIds, getCourse, getCourseTree } from "@/lib/queries";
import { levelOf } from "@/lib/social";
import { courseTitle, getCourseView } from "@/lib/view";

export default async function CoursePage({ params, searchParams }: PageProps<"/classroom/[courseId]">) {
  const user = await requireUser();
  const isAdmin = user.role === "admin";
  const { courseId } = await params;
  const sp = await searchParams;
  const course = getCourse(courseId);
  if (!course || (!isAdmin && (!course.published || course.access === "private"))) notFound();
  if (!isAdmin && course.access === "level" && levelOf(user.id) < course.min_level) {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-line bg-white p-8 text-center">
        <div className="mb-3 text-4xl">🔒</div>
        <h1 className="text-xl font-bold">{course.title}</h1>
        <p className="mt-2 text-[15px] text-ink-2">
          Este curso se desbloquea en el nivel {course.min_level}. Sube de nivel ganando monedas: completando lecciones, consiguiendo cromos,
          logros y «me gusta» en la comunidad.
        </p>
        <div className="mt-5 flex justify-center gap-3">
          <Link href="/leaderboards" className="rounded-full border border-line px-4 py-2.5 text-[15px] hover:bg-page">
            Ver niveles
          </Link>
          <Link href="/community" className="rounded-full bg-ink text-white px-4 py-2.5 text-[15px] font-semibold">
            Ir a la comunidad
          </Link>
        </div>
      </div>
    );
  }

  const modules = getCourseTree(courseId, isAdmin);
  const lessons = modules.flatMap((m) => m.lessons);
  const completed = getCompletedLessonIds(user.id, courseId);
  const lesson = lessons.find((l) => l.id === sp.md) ?? lessons[0];
  const editing = isAdmin && sp.preview !== "1" && !!lesson;
  const idx = lesson ? lessons.indexOf(lesson) : -1;
  const publishedIds = new Set(lessons.filter((l) => l.published).map((l) => l.id));
  const doneCount = completed.filter((id) => publishedIds.has(id)).length;
  const quizQuestions = lesson && !editing ? publicQuiz(lesson.id) : [];
  const pct = publishedIds.size ? (doneCount / publishedIds.size) * 100 : 0;

  const title = courseTitle(course, await getCourseView());
  const moduleOfLesson = lesson ? modules.find((m) => m.id === lesson.module_id) : undefined;
  const nextLesson = lessons[idx + 1];
  // Si la lección es un paso de su ruta de la primera semana, «A continuación» lleva al siguiente paso (aunque sea de otro curso).
  const route = routeFor(goalOf(user.id));
  const steps = route && lesson ? routeSteps(user, route) : [];
  const k = lesson ? steps.findIndex((s) => s.lessonId === lesson.id) : -1;
  const routeInfo =
    route && k >= 0
      ? { goal: route.goal, emoji: route.emoji, win: route.win, step: k + 1, total: steps.length, next: steps[k + 1] ? { href: `/classroom/${steps[k + 1].courseId}?md=${steps[k + 1].lessonId}`, title: steps[k + 1].title } : null }
      : undefined;

  return (
    // En pantallas medianas y grandes todo cabe sin bajar: índice y lección ocupan el alto de la ventana
    // y cada uno se desplaza por dentro si no le cabe.
    <div className="game-light flex flex-col gap-4 md:-mt-4 md:h-[calc(100dvh-172px)]">
      {/* Barra fina del curso: volver, título, lección y progreso */}
      <div className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2">
        <Link href="/classroom" className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-[14px] font-medium text-ink-2 shadow-[0_1px_3px_rgba(0,0,0,.06)] ring-1 ring-black/5 hover:text-ink">
          <ArrowLeftIcon className="h-4 w-4" /> Cursos
        </Link>
        <h1 className="min-w-0 flex-1 truncate text-[20px] font-bold tracking-[-0.02em]">{title}</h1>
        {lesson && (
          <span className="hidden shrink-0 text-[13px] font-semibold uppercase tracking-[.14em] text-[#0a84ff] sm:inline">
            Lección {idx + 1} de {lessons.length}
            {moduleOfLesson && modules.length > 1 ? ` · ${moduleOfLesson.title}` : ""}
          </span>
        )}
        {routeInfo && (
          <Link href="/classroom" title={`Tu ruta: ${routeInfo.goal}`} className="shrink-0 rounded-full bg-[#0a84ff]/10 px-3 py-1 text-[13px] font-semibold text-[#0a84ff] hover:bg-[#0a84ff]/15">
            {routeInfo.emoji} Tu ruta · paso {routeInfo.step} de {routeInfo.total}
          </Link>
        )}
        {publishedIds.size > 0 && (
          <span className="flex shrink-0 items-center gap-2 text-[13px] text-mute">
            <span className="h-1.5 w-14 overflow-hidden rounded-full bg-black/10 sm:w-28">
              <span className="block h-full rounded-full bg-[linear-gradient(90deg,#0a84ff,#8b5cf6)]" style={{ width: `${pct}%` }} />
            </span>
            <b className="tabular-nums text-ink">
              {doneCount}/{publishedIds.size}
            </b>
          </span>
        )}
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-5 md:flex-row">
        <CourseSidebar
          course={{ id: course.id, title }}
          modules={modules}
          completed={completed}
          currentLessonId={lesson?.id}
          pct={pct}
          isAdmin={isAdmin}
        />
        <section className="min-w-0 flex-1 rounded-[28px] bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,.06),0_20px_50px_-30px_rgba(0,40,120,.3)] ring-1 ring-black/5 md:overflow-y-auto md:p-6">
          {!lesson ? (
            <div className="py-16 text-center text-mute">
              {isAdmin
                ? "Este curso aún no tiene lecciones. Pulsa «＋ Lección» en el índice de la izquierda para crear la primera."
                : "Este curso aún no tiene lecciones. ¡Pronto habrá contenido!"}
            </div>
          ) : editing ? (
            <>
              <LessonInlineEditor key={lesson.id} lesson={lesson} done={completed.includes(lesson.id)} />
              <QuizEditor key={`quiz-${lesson.id}`} lessonId={lesson.id} initial={getQuiz(lesson.id)} />
            </>
          ) : (
            <LessonView
              lesson={lesson}
              done={completed.includes(lesson.id)}
              isAdmin={isAdmin}
              prevId={lessons[idx - 1]?.id}
              nextId={nextLesson?.id}
              nextTitle={nextLesson?.title}
              route={routeInfo}
              celebration={(() => {
                const fx = equipped(user.id).fx;
                return fx && Object.hasOwn(CELEBRATIONS, fx) ? CELEBRATIONS[fx] : null;
              })()}
              quiz={
                quizQuestions.length > 0 && (
                  <LessonQuiz key={lesson.id} lessonId={lesson.id} questions={quizQuestions} previous={getQuizResult(user.id, lesson.id)} />
                )
              }
            />
          )}
        </section>
      </div>
    </div>
  );
}
