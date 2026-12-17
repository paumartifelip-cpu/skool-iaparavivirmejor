import Link from "next/link";
import { lockLabel } from "@/lib/courses/course-lock";
import { Suspense } from "react";
import type { CinemaExtra, CourseCard, NewEpisode } from "@/lib/courses/queries";
import CourseBadge from "@/components/courses/CourseBadge";
import { videoThumb } from "@/lib/core/text";
import { youTubeId } from "@/lib/courses/video";
import CinemaRow from "@/components/courses/cinema/CinemaRow";
import HeroTrailer from "@/components/courses/cinema/HeroTrailer";
import PreviewCard, { type Preview } from "@/components/courses/cinema/PreviewCard";
import WatchlistButton from "@/components/courses/cinema/WatchlistButton";
import { levelName } from "@/lib/rewards/levels";
import WarmImages from "@/components/ui/WarmImages";
import Cover from "@/components/ui/Cover";
import AppCircles from "@/components/courses/AppCircles";
import { APPS_SHELF, isAppsShelf } from "@/lib/courses/apps";
import { shelfRank } from "@/lib/courses/phases";
import Bola from "@/components/ui/Bola";

type Course = CourseCard & CinemaExtra;

const PATH_SHELF = "El camino";
const DEFAULT_SHELF = "Todas las series";
/** Ancho de cada tarjeta: siempre caben enteras (2 en móvil, 3 en tableta, 4 en ordenador). */
/** En el móvil, una y media: la que asoma dice que hay más deslizando. */
const CARD = "shrink-0 snap-start basis-[44%] sm:basis-[calc((100%-24px)/3)] lg:basis-[calc((100%-36px)/4)]";
const isPath = (title: string) => /^\s*(\d|👉)/u.test(title);

/** Vista «Cine»: portada destacada y filas de series para deslizar. */
export default function CourseCinema({
  courses,
  episodes,
  firstName,
  isLocked,
  isAdmin,
  toolbar,
  footer,
}: {
  toolbar?: React.ReactNode;
  /** Encima de las filas: «Tu siguiente paso». */
  footer?: React.ReactNode;
  courses: Course[];
  episodes: NewEpisode[];
  firstName: string;
  isLocked: (c: CourseCard) => boolean;
  isAdmin: boolean;
}) {
  const open = courses.filter((c) => !isLocked(c));
  const pct = (c: Course) => (c.total ? Math.round((c.done / c.total) * 100) : 0);
  const watching = open
    .filter((c) => c.done > 0 && c.done < c.total)
    .sort((a, b) => (b.lastAt ?? "").localeCompare(a.lastAt ?? ""));
  const top = open
    .filter((c) => c.popular > 0)
    .sort((a, b) => b.popular - a.popular || a.position - b.position)
    .slice(0, 10);
  const finished = open.filter((c) => c.total > 0 && c.done >= c.total);
  const myList = courses.filter((c) => c.inList);

  // Filas por nombre de «fila» (editable en cada curso); sin nombre, se agrupan solas.
  const shelves = new Map<string, Course[]>();
  const apps = courses.filter((c) => isAppsShelf(c.shelf));
  for (const c of courses) {
    if (isAppsShelf(c.shelf)) continue; // las apps van aparte, al final
    const name = c.shelf?.trim() || (isPath(c.title) ? PATH_SHELF : DEFAULT_SHELF);
    shelves.set(name, [...(shelves.get(name) ?? []), c]);
  }
  const shelfList = [...shelves].sort(([a], [b]) => shelfRank(a) - shelfRank(b));

  const hero = watching[0] ?? open.find((c) => c.done === 0 && c.total > 0) ?? open[0] ?? courses[0];
  if (!hero) return null;

  return (
    // A pantalla completa: se sale del contenedor central y ocupa todo el ancho de la ventana.
    <div data-cine className="relative left-1/2 -my-8 w-screen -translate-x-1/2 bg-[#141414] pb-12 text-white md:-my-10">
      {/* Las portadas, ya descargadas antes de llegar a ellas */}
      <WarmImages urls={courses.map((c) => c.cover)} />
      {/* Móvil: arriba las chapas para cambiar de vista y debajo la portada protagonista */}
      <div className="relative max-sm:flex max-sm:flex-col max-sm:pt-3">
        <Hero course={hero} pct={pct(hero)} />
        {toolbar && <div className="absolute right-6 top-5 z-[2] max-sm:static max-sm:order-first max-sm:mb-4 max-sm:flex max-sm:justify-center max-sm:px-4 max-sm:[&_[role=radiogroup]]:bg-white/[.12] max-sm:[&_[role=radio][aria-checked=false]]:text-white/80 md:right-10">{toolbar}</div>}
      </div>

      <div className="relative z-[1] -mt-10 space-y-8 max-sm:mt-8">
        {watching.length > 0 && (
          <CinemaRow title={`Seguir viendo para ${firstName}`}>
            {watching.map((c) => (
              <EpisodeCard key={c.id} course={c} pct={pct(c)} />
            ))}
          </CinemaRow>
        )}

        {myList.length > 0 && (
          <CinemaRow title="Mi lista">
            {myList.map((c) => (
              <Poster key={c.id} course={c} pct={pct(c)} locked={isLocked(c)} />
            ))}
          </CinemaRow>
        )}

        {top.length >= 3 && (
          <CinemaRow title="Lo más visto en la escuela este mes">
            {top.map((c, i) => (
              <TopPoster key={c.id} course={c} rank={i + 1} />
            ))}
          </CinemaRow>
        )}

        {episodes.length > 0 && (
          <CinemaRow title="Episodios nuevos">
            {episodes.map((e) => (
              <NewEpisodeCard key={e.id} episode={e} />
            ))}
          </CinemaRow>
        )}

        {shelfList.map(([name, list]) => (
          <CinemaRow key={name} title={name}>
            {list.map((c) => (
              <Poster key={c.id} course={c} pct={pct(c)} locked={isLocked(c)} />
            ))}
          </CinemaRow>
        ))}

        {apps.length > 0 && (
          <section className="px-6 max-sm:px-4 md:px-10">
            <h2 className="mb-4 text-[20px] font-bold tracking-tight text-white max-sm:text-[18px] max-sm:font-semibold md:text-[22px]">{APPS_SHELF}</h2>
            <AppCircles apps={apps} dark hrefBase="/classroom?serie=" />
          </section>
        )}

        {finished.length > 0 && (
          <CinemaRow title="Vuelve a verlas">
            {finished.map((c) => (
              <Poster key={c.id} course={c} pct={100} />
            ))}
          </CinemaRow>
        )}

        {footer && <div className="mx-auto max-w-[1085px] px-6 pt-4 md:px-10">{footer}</div>}

        {isAdmin && (
          <p className="px-6 text-[13px] text-white/50 md:px-10">
            Para agrupar cursos en filas, edita cada curso (vista ilustrada) y rellena «Fila en la vista Cine».
          </p>
        )}
      </div>
    </div>
  );
}

/** Abre la ficha de la serie (episodios, temporadas y similares). */
function info(c: Course) {
  return `/classroom?serie=${c.id}`;
}

function preview(c: Course, pct: number): Preview {
  return {
    courseId: c.id,
    title: c.title,
    cover: c.cover,
    playHref: href(c),
    infoHref: info(c),
    inList: !!c.inList,
    pct,
    episodes: c.total,
    badge: c.newLessons > 0 ? "Episodios nuevos" : null,
    shelf: c.shelf?.trim() || (isPath(c.title) ? PATH_SHELF : null),
    level: c.access === "level" ? c.min_level : null,
  };
}

function ago(date: string) {
  const days = Math.floor((Date.now() - new Date(date.replace(" ", "T") + "Z").getTime()) / 86_400_000);
  return days <= 0 ? "Hoy" : days === 1 ? "Ayer" : `Hace ${days} días`;
}

/** «Episodios nuevos»: cada lección recién subida con su miniatura, directa al reproductor. */
function NewEpisodeCard({ episode }: { episode: NewEpisode }) {
  const thumb = videoThumb(episode.video_url) ?? episode.cover;
  return (
    <Link href={`/ver/${episode.id}`} className={`group ${CARD}`} title={episode.title}>
      <div className="relative aspect-[1.87] overflow-hidden rounded-md bg-[#2a2a2a] shadow-lg transition duration-300 group-hover:ring-2 group-hover:ring-white/70">
        <Cover src={thumb} title={episode.title} size="none" loading="lazy" draggable={false} className="h-full w-full transition duration-500 group-hover:scale-105" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
        <span className="absolute left-0 top-0 rounded-br-md bg-[#e11d48] px-2.5 py-1 text-[12px] font-bold">Nuevo</span>
        <span className="absolute left-1/2 top-1/2 grid h-12 w-12 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 border-white bg-black/50 pl-0.5 text-[18px] opacity-0 backdrop-blur transition group-hover:scale-110 group-hover:opacity-100">
          ▶
        </span>
        <span className="absolute bottom-2 right-2 rounded bg-black/70 px-1.5 py-0.5 text-[11px] font-bold">{ago(episode.created_at)}</span>
      </div>
      <p className="mt-2 truncate text-[13px] font-semibold text-white/60 max-sm:hidden">{episode.course_title}</p>
      <p className="line-clamp-2 text-[14px] font-bold leading-snug max-sm:mt-2 lg:text-[15px]">{episode.title}</p>
    </Link>
  );
}

function href(c: Course) {
  return c.nextLesson ? `/ver/${c.nextLesson}` : info(c);
}

function Hero({ course, pct }: { course: Course; pct: number }) {
  const started = course.done > 0 && pct < 100;
  // Avance: el episodio que toca. Si ese es de texto, no hay avance (no se pone otro vídeo cualquiera).
  const video = course.nextLesson ? course.nextVideo : course.firstVideo;
  const trailer = video ? youTubeId(video) : null;
  return (
    <div className="relative max-sm:mx-4 max-sm:overflow-hidden max-sm:rounded-[22px] max-sm:bg-[#1f1f1f] max-sm:ring-1 max-sm:ring-white/15 md:h-[min(53.5vw,calc(100svh-72px))] md:min-h-[560px] lg:min-h-[460px]">
      <Link href={info(course)} scroll={false} tabIndex={-1} aria-hidden className="relative block md:absolute md:inset-0">
        <Cover src={course.cover} title={course.title} size="none" className="aspect-[1.87] w-full max-sm:aspect-[16/9] md:aspect-auto md:h-full" />
        {trailer && (
          <Suspense>
            <HeroTrailer videoId={trailer} />
          </Suspense>
        )}
        <div className="absolute inset-0 hidden bg-gradient-to-r from-black/80 via-black/30 to-transparent md:block" />
        <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#141414] to-transparent max-sm:h-1/2 max-sm:from-[#1f1f1f] md:h-32" />
      </Link>

      <div className="relative flex flex-col justify-end gap-3 px-6 pb-14 pt-1 max-sm:-mt-14 max-sm:items-center max-sm:gap-2 max-sm:px-4 max-sm:pb-4 max-sm:text-center md:absolute md:inset-y-0 md:left-0 md:max-w-[85%] md:gap-4 lg:max-w-[min(60%,760px)] md:px-10 md:pb-24 lg:px-14">
        <span className="flex items-center gap-2 text-[12px] font-bold uppercase tracking-[0.3em] text-[#f8d481] max-sm:hidden">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img loading="lazy" decoding="async" src="/app/logo-192.png" alt="" className="h-7 w-7 rounded-md ring-1 ring-white/20" />
          Serie original de la escuela
        </span>
        <h1 className="line-clamp-3 break-words text-3xl font-black uppercase leading-[0.95] tracking-wide drop-shadow-lg max-sm:text-[21px] max-sm:font-bold max-sm:normal-case max-sm:leading-tight max-sm:tracking-[-0.01em] max-sm:drop-shadow-none md:text-4xl lg:text-5xl xl:text-6xl">{course.title}</h1>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[15px] font-medium text-white/90 max-sm:justify-center max-sm:text-[15px] max-sm:font-normal max-sm:text-white/70">
          <span className="max-sm:hidden">Serie</span>
          <span className="max-sm:hidden">
            <Dot />
          </span>
          <span>{course.total === 0 ? "Próximamente" : `${course.total} ${course.total === 1 ? "episodio" : "episodios"}`}</span>
          {course.done > 0 && (
            <>
              <Dot />
              <span>{pct} % visto</span>
            </>
          )}
          {course.access === "level" && (
            <span className="ml-1 rounded bg-[#f97316] px-1.5 py-0.5 text-[13px] font-bold">{levelName(course.min_level)}+</span>
          )}
        </div>
        {course.description && <p className="line-clamp-3 max-sm:hidden text-[16px] leading-relaxed text-white/90 md:line-clamp-2 lg:line-clamp-3 lg:text-[17px]">{course.description}</p>}
        <div className="flex flex-wrap gap-3 pt-1 max-sm:w-full max-sm:flex-col max-sm:gap-2.5">
          <Link
            href={href(course)}
            className="flex items-center gap-2 rounded-md bg-white px-6 py-2.5 text-[17px] font-bold text-black transition hover:bg-white/80 max-sm:min-h-[48px] max-sm:justify-center max-sm:rounded-full max-sm:text-[17px] max-sm:font-semibold"
          >
            <span aria-hidden>▶</span> {started ? "Continuar" : pct === 100 ? "Volver a ver" : "Empezar"}
          </Link>
          <Link
            href={info(course)}
            scroll={false}
            className="flex items-center gap-2 rounded-md bg-white/20 px-6 py-2.5 text-[17px] font-bold backdrop-blur transition hover:bg-white/30 max-sm:hidden"
          >
            <span aria-hidden>ⓘ</span> Más información
          </Link>
          {/* En el móvil, «Mi lista» está dentro de la ficha de la serie: aquí, un solo botón */}
          <div className="contents max-sm:hidden">
            <WatchlistButton key={String(course.inList)} courseId={course.id} inList={!!course.inList} variant="wide" />
          </div>
        </div>
        {started && (
          <div className="h-1 w-64 overflow-hidden rounded-full bg-white/25 max-sm:hidden">
            <div className="h-full bg-[#ef4444]" style={{ width: `${pct}%` }} />
          </div>
        )}
      </div>
    </div>
  );
}

function Dot() {
  return <span className="text-white/50">•</span>;
}

function Badge({ course, pct }: { course: Course; pct: number }) {
  if (course.newLessons > 0)
    return (
      <span className="rounded-br-md bg-[#e11d48] px-2.5 py-1 text-[12px] font-bold">
        {/* En el móvil, una palabra: la tarjeta es pequeña */}
        <span className="max-sm:hidden">Episodios nuevos</span>
        <span className="sm:hidden">Nuevo</span>
      </span>
    );
  if (pct === 100) return <span className="rounded-br-md bg-[#16a34a] px-2.5 py-1 text-[12px] font-bold">✓ Completada</span>;
  return null;
}

function Poster({ course, pct, showProgress, locked }: { course: Course; pct: number; showProgress?: boolean; locked?: boolean }) {
  const inner = (
    <>
      <div className="relative aspect-[1.87] overflow-hidden rounded-md bg-[#2a2a2a] shadow-lg ring-white/0 transition duration-300 group-hover:ring-2 group-hover:ring-white/70">
        <Cover src={course.cover} title={course.title} size="none" loading="lazy" draggable={false} className="h-full w-full transition duration-500 group-hover:scale-105" />
        {!locked && <CourseBadge badge={course.badge} className="left-2 top-2" />}
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent px-3 pb-2 pt-8">
          <h3 className="line-clamp-2 text-[14px] font-bold leading-tight drop-shadow lg:text-[15px]">{course.title}</h3>
        </div>
        <div className="absolute left-0 top-0">
          <Badge course={course} pct={pct} />
        </div>
        {!course.published && (
          <span className="absolute bottom-9 left-2 rounded bg-black/70 px-2 py-0.5 text-[11px] font-bold">Oculto</span>
        )}
        {locked && (
          <div className="absolute inset-0 grid place-items-center bg-black/60 text-center text-[14px] font-bold">
            <Bola name="bloqueado" size={18} className="-my-1 mr-1 align-middle" />{lockLabel(course, true)}
          </div>
        )}
        <span className="absolute right-2 top-2 grid h-9 w-9 place-items-center rounded-full bg-white text-black opacity-0 shadow transition group-hover:opacity-100">
          ▶
        </span>
      </div>
      {showProgress && (
        <div className="mx-auto mt-2 h-1 w-3/5 overflow-hidden rounded-full bg-white/25">
          <div className="h-full bg-[#ef4444]" style={{ width: `${pct}%` }} />
        </div>
      )}
    </>
  );
  return (
    <PreviewCard className={CARD} preview={locked ? null : preview(course, pct)}>
      <Link href={info(course)} scroll={false} className="group block" title={locked ? "Sube de nivel para desbloquearla" : course.description || course.title}>
        {inner}
      </Link>
    </PreviewCard>
  );
}

/** «Seguir viendo»: el episodio que toca, con su miniatura, y directo al reproductor. */
function EpisodeCard({ course, pct }: { course: Course; pct: number }) {
  const thumb = videoThumb(course.nextVideo) ?? course.cover;
  return (
    <Link href={href(course)} className={`group ${CARD}`} title={course.nextTitle ?? course.title}>
      <div className="relative aspect-[1.87] overflow-hidden rounded-md bg-[#2a2a2a] shadow-lg transition duration-300 group-hover:ring-2 group-hover:ring-white/70">
        <Cover src={thumb} title={course.title} size="none" loading="lazy" draggable={false} className="h-full w-full transition duration-500 group-hover:scale-105" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/20" />
        <span className="absolute left-1/2 top-1/2 grid h-12 w-12 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 border-white bg-black/50 pl-0.5 text-[18px] opacity-90 backdrop-blur max-sm:backdrop-blur-none transition group-hover:scale-110 group-hover:bg-white group-hover:text-black">
          ▶
        </span>
        {course.cover && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={course.cover} alt="" loading="lazy" className="absolute left-2 top-2 h-8 w-[60px] rounded object-cover shadow ring-1 ring-black/40" />
        )}
        <div className="absolute inset-x-0 bottom-0 h-1 bg-white/25">
          <div className="h-full bg-[#e50914]" style={{ width: `${Math.max(pct, 3)}%` }} />
        </div>
      </div>
      <p className="mt-2 truncate text-[13px] font-semibold text-white/60 max-sm:hidden">{course.title}</p>
      <p className="line-clamp-1 text-[14px] font-bold leading-snug max-sm:mt-2 lg:text-[15px]">{course.nextTitle ?? "Siguiente episodio"}</p>
    </Link>
  );
}

function TopPoster({ course, rank }: { course: Course; rank: number }) {
  return (
    <PreviewCard className={CARD} preview={preview(course, course.total ? Math.round((course.done / course.total) * 100) : 0)}>
    <Link href={info(course)} scroll={false} className="group flex items-center" title={course.title}>
      <span
        aria-hidden
        className="relative z-0 -mr-3 w-[30%] shrink-0 select-none text-right text-[72px] font-black leading-none text-[#141414] sm:text-[100px] lg:text-[120px]"
        style={{ WebkitTextStroke: "3px #6b6b6b" }}
      >
        {rank}
      </span>
      <div className="relative z-[1] aspect-[1.87] min-w-0 flex-1 overflow-hidden rounded-md bg-[#2a2a2a] shadow-lg transition duration-300 group-hover:ring-2 group-hover:ring-white/70">
        <Cover src={course.cover} title={course.title} size="none" loading="lazy" className="h-full w-full transition duration-500 group-hover:scale-105" />
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 to-transparent px-2 pb-1.5 pt-6">
          <h3 className="line-clamp-2 text-[12px] font-bold leading-tight lg:text-[13px]">{course.title}</h3>
        </div>
      </div>
    </Link>
    </PreviewCard>
  );
}
