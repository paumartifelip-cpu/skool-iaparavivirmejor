import { notFound, redirect } from "next/navigation";
import { courseLocked } from "@/lib/auth/access";
import CinemaPlayer from "@/components/courses/cinema/CinemaPlayer";
import { requireUser } from "@/lib/auth/auth";
import { db } from "@/lib/core/db";
import { getCompletedLessonIds, getCourse, getCourseTree } from "@/lib/courses/queries";
import { getQuizResult, publicQuiz } from "@/lib/courses/quiz";
import { videoThumb } from "@/lib/core/text";
import { toEmbed } from "@/lib/courses/video";

export const metadata = { title: "Viendo · IA para Vivir Mejor" };

/** Reproductor a pantalla completa de la vista Cine (un episodio = una lección). */
export default async function WatchPage({ params }: PageProps<"/ver/[lessonId]">) {
  const user = await requireUser();
  const isAdmin = user.role === "admin";
  const { lessonId } = await params;

  const found = await lessonCourse(lessonId);
  if (!found) notFound();
  const course = await getCourse(found);
  if (!course || (!isAdmin && (!course.published || course.access === "private"))) notFound();
  if (await courseLocked(user, course)) notFound();

  const modules = (await getCourseTree(course.id, isAdmin)).filter((m) => m.lessons.length > 0);
  const episodes = modules.flatMap((m, s) => m.lessons.map((l, e) => ({ ...l, season: s + 1, episode: e + 1, seasonTitle: m.title })));
  const idx = episodes.findIndex((l) => l.id === lessonId);
  if (idx < 0) notFound();
  const lesson = episodes[idx];
  const next = episodes[idx + 1] ?? null;
  const completed = new Set(await getCompletedLessonIds(user.id, course.id));
  // Lecciones en orden: si aún no ha acabado la anterior, le llevamos a la que le toca
  if (course.sequential && !isAdmin) {
    const first = episodes.findIndex((l) => l.published && !completed.has(l.id));
    if (first >= 0 && idx > first && !completed.has(lesson.id)) redirect(`/classroom/${course.id}?md=${episodes[first].id}`);
  }
  const hasQuiz = (await publicQuiz(lesson.id)).length > 0;
  // Sin aprobar el test (y sin la lección completada), el episodio no se da por visto
  const quizPassed = hasQuiz && (completed.has(lesson.id) || ((await getQuizResult(user.id, lesson.id))?.xp ?? 0) > 0);

  return (
    <CinemaPlayer
      key={lesson.id}
      courseId={course.id}
      courseTitle={course.title}
      lesson={{
        id: lesson.id,
        title: lesson.title,
        label: `${modules.length > 1 ? `T${lesson.season}:` : ""}E${lesson.episode}`,
        content: lesson.content,
        done: completed.has(lesson.id),
      }}
      video={lesson.video_url ? toEmbed(lesson.video_url) : null}
      next={next ? { id: next.id, title: next.title, thumb: videoThumb(next.video_url) ?? course.cover } : null}
      episodes={episodes.map((l) => ({
        id: l.id,
        title: l.title,
        label: `${modules.length > 1 ? `T${l.season}:` : ""}E${l.episode}`,
        done: completed.has(l.id),
        thumb: videoThumb(l.video_url) ?? course.cover,
      }))}
      quiz={hasQuiz && !quizPassed}
    />
  );
}

async function lessonCourse(lessonId: string): Promise<string | null> {
  const row = await db.prepare("SELECT course_id FROM lessons WHERE id = ?").get(lessonId) as { course_id: string } | undefined;
  return row?.course_id ?? null;
}
