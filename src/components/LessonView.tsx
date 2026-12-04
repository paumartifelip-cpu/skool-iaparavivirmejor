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
  nextTitle,
  route,
  celebration,
  quiz,
}: {
  celebration?: { rain: string[]; shout?: string } | null;
  /** Si es un paso de su ruta: el siguiente paso de la ruta (o null si es el último). */
  route?: { goal: string; win: string; step: number; total: number; next: { href: string; title: string } | null };
  quiz?: React.ReactNode;
  lesson: Lesson;
  done: boolean;
  isAdmin: boolean;
  prevId?: string;
  nextId?: string;
  nextTitle?: string;
}) {
  const base = `/classroom/${lesson.course_id}`;
  const q = isAdmin ? "&preview=1" : "";
  return (
    <article>
      {isAdmin && (
        <p className="mb-4 rounded-2xl bg-accent/10 px-4 py-2 text-sm font-medium text-accent">
          👁 Estás viendo la lección como la ve un alumno.
        </p>
      )}
      <div className="mb-4 flex items-start justify-between gap-4">
        <h2 className="text-[26px] font-bold leading-[1.15] tracking-[-0.025em]">{lesson.title}</h2>
        <div className="flex shrink-0 items-center gap-2">
          {isAdmin && (
            <Link
              href={`${base}?md=${lesson.id}`}
              className="flex items-center gap-1.5 rounded-full border border-line px-3 py-2 text-sm font-medium hover:bg-page"
            >
              <PencilIcon className="h-4 w-4" /> Volver a editar
            </Link>
          )}
          <CompleteButton lessonId={lesson.id} done={done} celebration={celebration} />
        </div>
      </div>
      {!lesson.published && (
        <p className="mb-4 flex items-center gap-2 rounded-lg bg-page px-3 py-2 text-sm text-mute">
          <EyeOffIcon className="h-4 w-4" /> Borrador: los miembros todavía no ven esta lección.
        </p>
      )}
      {lesson.video_url && (
        <div className="lesson-media">
          <VideoPlayer url={lesson.video_url} />
        </div>
      )}
      {lesson.content ? (
        <div className="prose-lesson mt-6" dangerouslySetInnerHTML={{ __html: lesson.content }} />
      ) : (
        !lesson.video_url && <p className="text-mute">Esta lección todavía no tiene contenido.</p>
      )}
      {quiz}
      <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-black/10 pt-6 text-[15px]">
        {prevId ? (
          <Link href={`${base}?md=${prevId}${q}`} className="rounded-full bg-black/[.05] px-5 py-2.5 font-medium text-ink-2 hover:bg-black/10 hover:text-ink">
            ‹ Anterior
          </Link>
        ) : (
          <span />
        )}
        {route ? (
          route.next ? (
            <Link
              href={route.next.href}
              className="game-tile tile-row flex min-w-0 max-w-full items-center gap-4 rounded-[20px] bg-white py-3 pl-5 pr-3 shadow-[0_8px_24px_-12px_rgba(0,40,120,.35)] ring-1 ring-black/10 sm:max-w-[420px]"
            >
              <span className="min-w-0">
                <span className="block text-[12px] font-semibold uppercase tracking-[.18em] text-[#0a84ff]">
                  Tu ruta · paso {route.step + 1} de {route.total}
                </span>
                <span className="block truncate text-[16px] font-semibold">{route.next.title}</span>
              </span>
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[#0a84ff] text-[20px] text-white">›</span>
            </Link>
          ) : (
            <p className="max-w-full rounded-[20px] bg-[linear-gradient(90deg,rgba(255,205,46,.22),rgba(255,159,10,.12))] px-5 py-3 text-[15px] sm:max-w-[460px]">
              🏆 <b>Último paso de tu ruta.</b> Márcalo como completado y habrás conseguido: {route.win}.
            </p>
          )
        ) : nextId && (
          // A continuación: la siguiente lección como ficha de consola
          <Link
            href={`${base}?md=${nextId}${q}`}
            className="game-tile tile-row flex min-w-0 max-w-full items-center gap-4 rounded-[20px] bg-white py-3 pl-5 pr-3 shadow-[0_8px_24px_-12px_rgba(0,40,120,.35)] ring-1 ring-black/10 sm:max-w-[420px]"
          >
            <span className="min-w-0">
              <span className="block text-[12px] font-semibold uppercase tracking-[.18em] text-[#0a84ff]">A continuación</span>
              <span className="block truncate text-[16px] font-semibold">{nextTitle ?? "Siguiente lección"}</span>
            </span>
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-ink text-[20px] text-white">›</span>
          </Link>
        )}
      </div>
    </article>
  );
}
