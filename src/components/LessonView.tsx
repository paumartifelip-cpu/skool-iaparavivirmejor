import Link from "next/link";
import type { Lesson } from "@/lib/queries";
import CompleteButton from "./CompleteButton";
import VideoPlayer from "./VideoPlayer";
import { EyeOffIcon, PencilIcon } from "./icons";

export default function LessonView({
  lesson,
  done,
  isAdmin,
  prevId,
  nextId,
  quiz,
}: {
  quiz?: React.ReactNode;
  lesson: Lesson;
  done: boolean;
  isAdmin: boolean;
  prevId?: string;
  nextId?: string;
}) {
  const base = `/classroom/${lesson.course_id}`;
  const q = isAdmin ? "&preview=1" : "";
  return (
    <article>
      {isAdmin && (
        <p className="mb-5 rounded-2xl bg-accent/10 text-accent px-4 py-2.5 text-sm font-medium">
          👁 Estás viendo la lección como la ve un alumno.
        </p>
      )}
      <div className="mb-5 flex items-start justify-between gap-4">
        <h2 className="text-[24px] font-bold leading-tight">{lesson.title}</h2>
        <div className="flex shrink-0 items-center gap-2">
          {isAdmin && (
            <Link
              href={`${base}?md=${lesson.id}`}
              className="flex items-center gap-1.5 rounded-full border border-line px-3 py-2 text-sm font-medium hover:bg-page"
            >
              <PencilIcon className="h-4 w-4" /> Volver a editar
            </Link>
          )}
          <CompleteButton lessonId={lesson.id} done={done} />
        </div>
      </div>
      {!lesson.published && (
        <p className="mb-4 flex items-center gap-2 rounded-lg bg-page px-3 py-2 text-sm text-mute">
          <EyeOffIcon className="h-4 w-4" /> Borrador: los miembros todavía no ven esta lección.
        </p>
      )}
      {lesson.video_url && <VideoPlayer url={lesson.video_url} />}
      {lesson.content ? (
        <div className="prose-lesson mt-6" dangerouslySetInnerHTML={{ __html: lesson.content }} />
      ) : (
        !lesson.video_url && <p className="text-mute">Esta lección todavía no tiene contenido.</p>
      )}
      {quiz}
      <div className="mt-10 flex justify-between border-t border-line pt-5 text-[15px]">
        {prevId ? (
          <Link href={`${base}?md=${prevId}${q}`} className="text-mute hover:text-ink">‹ Anterior</Link>
        ) : <span />}
        {nextId && (
          <Link href={`${base}?md=${nextId}${q}`} className="font-medium hover:underline">Siguiente lección ›</Link>
        )}
      </div>
    </article>
  );
}
