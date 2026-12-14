import Link from "next/link";
import IntentLink from "@/components/ui/IntentLink";
import type { Lesson } from "@/lib/courses/queries";
import CompleteButton from "@/components/courses/CompleteButton";
import VideoPlayer from "@/components/courses/VideoPlayer";
import { EyeOffIcon, PencilIcon } from "@/components/ui/icons";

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
  needsTest = false,
  modern = false,
  kicker,
  prevHref,
  nextHref,
}: {
  /** Enlaces a la anterior/siguiente si no son del mismo curso (asignaturas del máster). */
  prevHref?: string;
  nextHref?: string;
  /** Texto pequeño encima del título (vista Máster: «Unidad 2 · Sesión 5»). */
  kicker?: string;
  /** Diseño nuevo: «Sesión 02» encima en pequeño y el nombre de la clase como título. */
  modern?: boolean;
  celebration?: { rain: string[]; shout?: string } | null;
  /** Si es un paso de su ruta: el siguiente paso de la ruta (o null si es el último). */
  route?: { goal: string; win: string; step: number; total: number; next: { href: string; title: string } | null };
  quiz?: React.ReactNode;
  /** La lección tiene test y aún no está completada: se completa aprobándolo (el botón lleva al test). */
  needsTest?: boolean;
  lesson: Lesson;
  done: boolean;
  isAdmin: boolean;
  prevId?: string;
  nextId?: string;
  nextTitle?: string;
}) {
  const base = `/classroom/${lesson.course_id}`;
  const q = "";
  return (
    <article>
      <div className="mb-6 flex items-start justify-between gap-4">
        {(() => {
          const m = kicker ? [lesson.title, kicker, lesson.title] : modern ? /^(.{0,24}?\d+)\s*[—–:\-]\s+(.+)$/.exec(lesson.title) : null;
          return m ? (
            <div className="min-w-0">
              <p className="text-[14px] font-medium text-[#1a73e8]">{m[1].trim()}</p>
              <h2 className="mt-1 text-[30px] font-semibold leading-[1.15] tracking-[-0.02em] text-[#202124] sm:text-[34px]">{m[2]}</h2>
            </div>
          ) : (
            <h2 className="text-[30px] font-semibold leading-[1.1] tracking-[-0.03em] sm:text-[34px]">{lesson.title}</h2>
          );
        })()}
        <div className="flex shrink-0 items-center gap-2">
          {isAdmin && (
            <Link
              href={`${base}?md=${lesson.id}&edit=1`}
              title="Solo lo ves tú"
              className="flex items-center gap-1.5 rounded-full border border-[#dadce0] px-4 py-2 text-sm font-medium text-[#3c4043] hover:bg-[#f8f9fa]"
            >
              <PencilIcon className="h-4 w-4" /> Editar lección
            </Link>
          )}
          {needsTest && !isAdmin ? (
            <a
              href="#test"
              title="Aprueba el test de abajo para completar la lección"
              className="flex shrink-0 items-center gap-1.5 rounded-full bg-white px-4 py-2.5 text-sm font-semibold text-ink shadow-[0_1px_2px_rgba(0,0,0,.06)] ring-1 ring-black/10 transition hover:ring-black/25"
            >
              🧠 Haz el test
            </a>
          ) : (
            <CompleteButton lessonId={lesson.id} done={done} celebration={celebration} />
          )}
        </div>
      </div>
      {!lesson.published && (
        <p className="mb-4 flex items-center gap-2 text-sm text-mute">
          <EyeOffIcon className="h-4 w-4" /> Borrador: los miembros todavía no ven esta lección.
        </p>
      )}
      {lesson.video_url && (
        <div className="lesson-media">
          <VideoPlayer url={lesson.video_url} />
        </div>
      )}
      {lesson.content ? (
        <div className="prose-lesson mt-8" dangerouslySetInnerHTML={{ __html: lesson.content }} />
      ) : (
        !lesson.video_url && <p className="text-mute">Esta lección todavía no tiene contenido.</p>
      )}
      {quiz}
      <div className="mt-12 flex flex-wrap items-center justify-between gap-4 pb-4 text-[15px]">
        {prevId ? (
          <IntentLink href={prevHref ?? `${base}?md=${prevId}${q}`} className="rounded-full px-4 py-2.5 font-medium text-mute transition hover:bg-black/[.05] hover:text-ink">
            ‹ Anterior
          </IntentLink>
        ) : (
          <span />
        )}
        {route ? (
          route.next ? (
            <IntentLink
              href={route.next.href}
              className="group flex min-w-0 max-w-full items-center gap-4 rounded-full bg-ink py-2.5 pl-6 pr-2.5 text-white transition hover:scale-[1.02] hover:shadow-[0_16px_40px_-14px_rgba(0,0,0,.5)] sm:max-w-[440px]"
            >
              <span className="min-w-0">
                <span className="block text-[12px] font-medium text-white/55">
                  Tu ruta · paso {route.step + 1} de {route.total}
                </span>
                <span className="block truncate text-[15px] font-semibold">{route.next.title}</span>
              </span>
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white text-[20px] text-ink">›</span>
            </IntentLink>
          ) : (
            <p className="max-w-full rounded-[20px] bg-[linear-gradient(90deg,rgba(255,205,46,.22),rgba(255,159,10,.12))] px-5 py-3 text-[15px] sm:max-w-[460px]">
              🏆 <b>Último paso de tu ruta.</b> Márcalo como completado y habrás conseguido: {route.win}.
            </p>
          )
        ) : nextId && (
          // A continuación: la siguiente lección
          <IntentLink
            href={nextHref ?? `${base}?md=${nextId}${q}`}
            className="group flex min-w-0 max-w-full items-center gap-4 rounded-full bg-ink py-2.5 pl-6 pr-2.5 text-white transition hover:scale-[1.02] hover:shadow-[0_16px_40px_-14px_rgba(0,0,0,.5)] sm:max-w-[440px]"
          >
            <span className="min-w-0">
              <span className="block text-[12px] font-medium text-white/55">A continuación</span>
              <span className="block truncate text-[15px] font-semibold">{nextTitle ?? "Siguiente lección"}</span>
            </span>
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white text-[20px] text-ink">›</span>
          </IntentLink>
        )}
      </div>
    </article>
  );
}
