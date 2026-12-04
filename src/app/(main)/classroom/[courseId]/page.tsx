import Link from "next/link";
import { notFound } from "next/navigation";
import CourseSidebar from "@/components/CourseSidebar";
import LessonInlineEditor from "@/components/LessonInlineEditor";
import LessonQuiz from "@/components/LessonQuiz";
import LessonView from "@/components/LessonView";
import QuizEditor from "@/components/QuizEditor";
import { getQuiz, getQuizResult, publicQuiz } from "@/lib/quiz";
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

  return (
    <div className="game-light">
      {/* Cabecera del curso: portada difuminada, título y progreso */}
      <section className="relative mb-6 overflow-hidden rounded-[32px] bg-white shadow-[0_20px_60px_-30px_rgba(0,40,120,.35)] ring-1 ring-black/5">
        {course.cover && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={course.cover} alt="" className="absolute inset-0 h-full w-full scale-110 object-cover" style={{ filter: "blur(40px) saturate(1.4)" }} />
        )}
        <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(255,255,255,.96)_0%,rgba(255,255,255,.84)_55%,rgba(255,255,255,.5)_100%)]" />
        <div className="relative flex items-center gap-8 p-6 sm:p-8">
          <div className="min-w-0 flex-1">
            <Link href="/classroom" className="inline-flex items-center gap-2 rounded-full bg-white/80 px-4 py-1.5 text-[14px] font-medium text-ink-2 ring-1 ring-black/10 hover:bg-white hover:text-ink">
              <ArrowLeftIcon className="h-4 w-4" /> Todos los cursos
            </Link>
            <p className="mt-5 text-[13px] font-semibold uppercase tracking-[.22em] text-[#0a84ff]">
              {pct >= 100 ? "✓ Curso terminado" : doneCount > 0 ? "Sigue donde lo dejaste" : "Curso"}
            </p>
            <h1 className="mt-2 text-[30px] font-bold leading-[1.05] tracking-[-0.03em] sm:text-[40px]">{title}</h1>
            {publishedIds.size > 0 && (
              <div className="mt-5 max-w-[460px]">
                <div className="flex justify-between text-[14px] text-ink/70">
                  <span>{Math.round(pct)} % hecho</span>
                  <b className="text-ink">
                    {doneCount} / {publishedIds.size} lecciones
                  </b>
                </div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-black/10">
                  <div className="h-full rounded-full bg-[linear-gradient(90deg,#0a84ff,#8b5cf6)]" style={{ width: `${pct}%` }} />
                </div>
              </div>
            )}
          </div>
          {course.cover && (
            <div className="hidden w-[300px] shrink-0 overflow-hidden rounded-[20px] shadow-[0_30px_70px_-25px_rgba(0,40,120,.45)] ring-1 ring-black/5 lg:block">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={course.cover} alt="" className="aspect-[16/9] w-full object-cover" />
            </div>
          )}
        </div>
      </section>

      <div className="flex flex-col gap-6 md:flex-row md:items-start">
        <CourseSidebar
          course={{ id: course.id, title }}
          modules={modules}
          completed={completed}
          currentLessonId={lesson?.id}
          pct={pct}
          isAdmin={isAdmin}
        />
        <section className="min-w-0 flex-1 rounded-[28px] bg-white p-6 shadow-[0_1px_3px_rgba(0,0,0,.06),0_20px_50px_-30px_rgba(0,40,120,.3)] ring-1 ring-black/5 md:p-9">
          {lesson && (
            <p className="mb-3 text-[13px] font-semibold uppercase tracking-[.18em] text-[#0a84ff]">
              Lección {idx + 1} de {lessons.length}
              {moduleOfLesson && modules.length > 1 ? ` · ${moduleOfLesson.title}` : ""}
            </p>
          )}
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
