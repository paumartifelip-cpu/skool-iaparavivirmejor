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

  return (
    <>
      <Link href="/classroom" className="mb-4 inline-flex items-center gap-2 text-[15px] text-mute hover:text-ink">
        <ArrowLeftIcon className="h-4 w-4" /> Todos los cursos
      </Link>
      <div className="flex flex-col gap-5 md:flex-row md:items-start">
        <CourseSidebar
          course={{ id: course.id, title: courseTitle(course, await getCourseView()) }}
          modules={modules}
          completed={completed}
          currentLessonId={lesson?.id}
          pct={pct}
          isAdmin={isAdmin}
        />
        <section className="min-w-0 flex-1 rounded-2xl border border-line bg-white p-6 md:p-8">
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
              nextId={lessons[idx + 1]?.id}
              quiz={
                quizQuestions.length > 0 && (
                  <LessonQuiz key={lesson.id} lessonId={lesson.id} questions={quizQuestions} previous={getQuizResult(user.id, lesson.id)} />
                )
              }
            />
          )}
        </section>
      </div>
    </>
  );
}
