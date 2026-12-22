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
  celebration,
  quiz,
  needsTest = false,
  modern = false,
  kicker,
  prevHref,
  nextHref,
  study = false,
}: {
  /** Modo Master: sin monedas ni cromos al completar. */
  study?: boolean;
  /** Enlaces a la anterior/siguiente si no son del mismo curso (asignaturas del máster). */
  prevHref?: string;
  nextHref?: string;
  /** Texto pequeño encima del título (vista Máster: «Unidad 2 · Sesión 5»). */
  kicker?: string;
  /** Diseño nuevo: «Sesión 02» encima en pequeño y el nombre de la clase como título. */
  modern?: boolean;
  celebration?: { rain: string[]; shout?: string } | null;
  /** Si es un paso de su ruta: el siguiente paso de la ruta (o null si es el último). */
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
    <article className="group/leccion max-sm:flex max-sm:flex-col">
      {/* En el móvil: título, vídeo a todo el ancho, «Haz el test» justo debajo y «Completar» al final, cuando ya se ha leído */}
      <div className="mb-6 flex flex-col items-start gap-4 max-sm:contents sm:flex-row sm:flex-wrap sm:justify-between">
        {(() => {
          const m = kicker ? [lesson.title, kicker, lesson.title] : modern ? /^(.{0,24}?\d+)\s*[—–:\-]\s+(.+)$/.exec(lesson.title) : null;
          return m ? (
            <div className="min-w-0 max-sm:-order-3 max-sm:mb-3 sm:flex-[1_1_300px]">
              <p className="text-[14px] font-medium text-[#1a73e8]">{m[1].trim()}</p>
              <h2 className="mt-1 max-sm:text-[21px] text-[30px] font-semibold leading-[1.15] tracking-[-0.02em] text-[#202124] sm:text-[34px]">{m[2]}</h2>
            </div>
          ) : (
            <h2 className="min-w-0 max-w-full max-sm:-order-3 max-sm:mb-3 max-sm:text-[21px] sm:flex-[1_1_300px] break-words text-[30px] font-semibold leading-[1.1] tracking-[-0.03em] sm:text-[34px]">{lesson.title}</h2>
          );
        })()}
        <div className={`flex max-w-full flex-wrap items-center gap-2 max-sm:mt-5 max-sm:flex-col-reverse max-sm:items-stretch sm:shrink-0 sm:flex-nowrap ${needsTest && lesson.video_url ? "max-sm:-order-1" : "max-sm:order-1"}`}>
          {isAdmin && (
            <Link
              href={`${base}?md=${lesson.id}&edit=1`}
              title="Solo lo ves tú"
              className="flex items-center gap-1.5 rounded-full border border-[#dadce0] px-4 py-2 max-sm:min-h-12 max-sm:justify-center text-sm font-medium text-[#3c4043] hover:bg-[#f8f9fa]"
            >
              <PencilIcon className="h-4 w-4" /> Editar lección
            </Link>
          )}
          {needsTest ? (
            <a
              href="#test"
              title="Aprueba el test de abajo para completar la lección"
              className="flex shrink-0 items-center gap-1.5 rounded-full max-sm:min-h-[50px] max-sm:justify-center max-sm:bg-[#ff6a1a] max-sm:text-[17px] max-sm:text-white max-sm:ring-0 bg-white px-4 py-2.5 text-sm font-semibold text-ink shadow-[0_1px_2px_rgba(0,0,0,.06)] ring-1 ring-black/10 transition hover:ring-black/25"
            >
              Haz el test
            </a>
          ) : (
            <CompleteButton lessonId={lesson.id} done={done} celebration={celebration} study={study} />
          )}
        </div>
      </div>
      {!lesson.published && (
        <p className="mb-4 flex items-center gap-2 text-sm text-mute">
          <EyeOffIcon className="h-4 w-4" /> Borrador: los miembros todavía no ven esta lección.
        </p>
      )}
      {lesson.video_url && (
        <div className="lesson-media max-sm:-order-2 max-sm:-mx-4 max-sm:[&>div]:rounded-none">
          <VideoPlayer url={lesson.video_url} />
        </div>
      )}
      {lesson.content ? (
        <div className="prose-lesson mt-8 max-sm:mt-5" dangerouslySetInnerHTML={{ __html: lesson.content }} />
      ) : (
        !lesson.video_url && <p className="text-mute">Esta lección todavía no tiene contenido.</p>
      )}
      {quiz && <div className="max-sm:order-2">{quiz}</div>}
      <div className="mt-12 flex flex-wrap items-center justify-between gap-4 max-sm:order-3 max-sm:group-has-[[data-test-en-curso]]/leccion:hidden max-sm:mt-5 max-sm:flex-col-reverse max-sm:items-stretch max-sm:gap-2 pb-4 text-[15px]">
        {prevId ? (
          <IntentLink href={prevHref ?? `${base}?md=${prevId}${q}`} className="rounded-full px-4 py-2.5 max-sm:grid max-sm:min-h-[52px] max-sm:place-items-center max-sm:bg-[#f2f2f6] max-sm:text-[17px] max-sm:font-semibold max-sm:text-ink font-medium text-mute transition hover:bg-black/[.05] hover:text-ink">
            ‹ Anterior
          </IntentLink>
        ) : (
          <span className="max-sm:hidden" />
        )}
        {nextId && (
          // A continuación: la siguiente lección
          <IntentLink
            href={nextHref ?? `${base}?md=${nextId}${q}`}
            className="group flex min-w-0 max-w-full items-center gap-4 rounded-full bg-ink py-2.5 pl-6 pr-2.5 text-white transition hover:scale-[1.02] max-sm:min-h-[76px] max-sm:rounded-[24px] max-sm:bg-[#f2f2f6] max-sm:py-3 max-sm:pl-5 max-sm:pr-3 max-sm:text-ink max-sm:hover:scale-100 sm:max-w-[440px]"
          >
            <span className="min-w-0 max-sm:flex-1">
              <span className="block text-[12px] font-medium text-white/55 max-sm:text-[15px] max-sm:text-[#6b7080]">A continuación</span>
              <span className="block truncate text-[15px] max-sm:whitespace-normal max-sm:text-[17px] max-sm:leading-snug font-semibold">{nextTitle ?? "Siguiente lección"}</span>
            </span>
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white text-[20px] text-ink max-sm:h-12 max-sm:w-12 max-sm:bg-[#ff6a1a] max-sm:text-white">›</span>
          </IntentLink>
        )}
      </div>
    </article>
  );
}
