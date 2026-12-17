import Link from "next/link";
import { lockLabel } from "@/lib/courses/course-lock";
import type { CinemaExtra, CourseCard, Module } from "@/lib/courses/queries";
import { excerpt, firstThumb, videoThumb } from "@/lib/core/text";
import SeasonPicker from "@/components/courses/cinema/SeasonPicker";
import SeriesModalShell from "@/components/courses/cinema/SeriesModalShell";
import WatchlistButton from "@/components/courses/cinema/WatchlistButton";
import { levelName } from "@/lib/rewards/levels";
import Cover from "@/components/ui/Cover";
import Bola from "@/components/ui/Bola";

type Course = CourseCard & CinemaExtra;

/** Ficha de una serie (curso) en la vista Cine: portada, episodios por temporada y series similares. */
export default function SeriesModal({
  course,
  modules,
  completed,
  locked,
  similar,
  certificate,
}: {
  course: Course;
  modules: Module[];
  completed: Set<string>;
  locked: boolean;
  similar: Course[];
  certificate: string | null;
}) {
  const pct = course.total ? Math.round((course.done / course.total) * 100) : 0;
  const started = course.done > 0 && pct < 100;
  const seasons = modules.filter((m) => m.lessons.length > 0);
  const nextSeason = Math.max(0, seasons.findIndex((m) => m.lessons.some((l) => l.id === course.nextLesson)));
  const first = seasons[0]?.lessons[0]?.id;
  const playHref = course.nextLesson ? `/ver/${course.nextLesson}` : first ? `/ver/${first}` : `/classroom/${course.id}`;

  return (
    <SeriesModalShell closeHref="/classroom">
      <div className="mx-auto max-w-[880px] overflow-hidden rounded-lg bg-[#181818] text-white shadow-2xl max-sm:min-h-full max-sm:rounded-none max-sm:shadow-none">
        {/* Portada */}
        <div className="relative">
          <Cover src={course.cover} title={course.title} size="none" className="aspect-[1.87] w-full max-sm:aspect-[16/9]" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#181818] via-[#181818]/10 to-transparent" />
          <Link
            href="/classroom"
            scroll={false}
            aria-label="Cerrar"
            className="absolute right-4 top-4 grid h-10 w-10 max-sm:right-3 max-sm:top-3 max-sm:h-12 max-sm:w-12 place-items-center rounded-full bg-[#181818] text-2xl leading-none hover:bg-[#2a2a2a]"
          >
            ×
          </Link>
          <div className="absolute inset-x-0 bottom-0 px-6 pb-6 max-sm:px-4 max-sm:pb-4 md:px-12 md:pb-10">
            <h1 className="mb-4 line-clamp-2 text-3xl font-black uppercase leading-[0.95] tracking-wide drop-shadow-lg md:text-5xl">{course.title}</h1>
            <div className="flex flex-wrap items-center gap-3">
            {locked ? (
              <span className="inline-flex items-center gap-2 rounded-md bg-white/20 px-6 py-2.5 text-[17px] font-bold backdrop-blur max-sm:backdrop-blur-none">
                <Bola name="bloqueado" size={20} className="-my-1 mr-1 align-middle" />{lockLabel(course)}
              </span>
            ) : (
              <Link href={playHref} className="inline-flex items-center gap-2 rounded-md bg-white px-7 py-2.5 text-[17px] font-bold text-black hover:bg-white/80 max-sm:min-h-[48px] max-sm:flex-1 max-sm:justify-center max-sm:rounded-[12px] max-sm:px-4">
                <span aria-hidden>▶</span> {started ? "Siguiente episodio" : pct === 100 ? "Volver a ver" : "Empezar"}
              </Link>
            )}
            <WatchlistButton courseId={course.id} inList={!!course.inList} variant="round" />
            </div>
          </div>
        </div>

        <div className="space-y-10 px-6 pb-10 md:px-12">
          {/* Datos y descripción */}
          <div className="grid gap-6 md:grid-cols-[1fr_260px]">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-[16px] text-white/80">
                <span>
                  {seasons.length} {seasons.length === 1 ? "temporada" : "temporadas"}
                </span>
                <span className="rounded border border-white/40 px-1.5 text-[12px] max-sm:hidden">HD</span>
                {course.newLessons > 0 && <span className="rounded bg-[#e11d48] px-1.5 py-0.5 text-[12px] font-bold text-white">Episodios nuevos</span>}
                {course.access === "level" && (
                  <span className="rounded bg-[#f97316] px-1.5 py-0.5 text-[12px] font-bold text-white">{levelName(course.min_level)}+</span>
                )}
              </div>
              {course.done > 0 && (
                <div className="mt-3 flex items-center gap-3 text-[14px] text-white/80">
                  <div className="h-1 w-40 overflow-hidden rounded-full bg-white/25">
                    <div className="h-full bg-[#ef4444]" style={{ width: `${pct}%` }} />
                  </div>
                  {course.done} de {course.total} episodios vistos
                </div>
              )}
              {certificate ? (
                <Link
                  href={`/certificado/${certificate}`}
                  className="mt-4 flex items-center gap-3 rounded-md border border-[#e6c46b]/60 bg-[#e6c46b]/15 px-4 py-3 text-[15px] transition hover:bg-[#e6c46b]/25"
                >
                  <Bola name="cursos" size={32} />
                  <span className="flex-1">
                    <b className="text-[#f8d481]">Serie completada.</b> Tu certificado está listo para LinkedIn.
                  </span>
                  <span className="shrink-0 font-bold text-[#f8d481]">Ver certificado →</span>
                </Link>
              ) : (
                !locked &&
                course.total > 0 && (
                  <p className="mt-4 flex items-center gap-3 rounded-md bg-white/5 px-4 py-3 text-[15px] text-white/80">
                    <Bola name="cursos" size={32} />
                    <span>
                      {course.done === 0
                        ? `Termina los ${course.total} episodios y llévate tu certificado para LinkedIn.`
                        : course.total - course.done === 1
                          ? "¡Te queda 1 episodio para tu certificado!"
                          : `Te quedan ${course.total - course.done} episodios para tu certificado.`}
                    </span>
                  </p>
                )
              )}
              {course.description && <p className="mt-4 text-[17px] leading-relaxed max-sm:line-clamp-4">{course.description}</p>}
            </div>
            {/* Ficha técnica: en el móvil sobra (ya se ve arriba) */}
            <div className="space-y-3 text-[14px] leading-snug max-sm:hidden">
              <p>
                <span className="text-white/50">Profe: </span>Pau
              </p>
              {course.shelf && (
                <p>
                  <span className="text-white/50">Categoría: </span>
                  {course.shelf}
                </p>
              )}
              <p>
                <span className="text-white/50">Episodios: </span>
                {course.total}
              </p>
              {course.popular > 0 && (
                <p>
                  <span className="text-white/50">Este mes: </span>
                  {course.popular} {course.popular === 1 ? "miembro la está viendo" : "miembros la están viendo"}
                </p>
              )}
            </div>
          </div>

          {/* Episodios */}
          {seasons.length === 0 ? (
            <p className="rounded-md bg-white/5 p-6 text-center text-white/70">Los episodios de esta serie llegarán muy pronto.</p>
          ) : (
            <SeasonPicker
              initial={nextSeason}
              seasons={seasons.map((m) => ({
                title: m.title,
                body: (
                  <ol className="divide-y divide-white/10 border-t border-white/10">
                    {m.lessons.map((l, i) => {
                      const done = completed.has(l.id);
                      const thumb = videoThumb(l.video_url) ?? firstThumb(l.content) ?? course.cover;
                      const isNext = l.id === course.nextLesson;
                      const row = (
                        <div className={`flex items-center gap-4 rounded-md px-3 py-5 transition max-sm:gap-3 max-sm:px-1 max-sm:py-3.5 md:gap-6 md:px-5 ${isNext ? "bg-white/10" : "hover:bg-white/5"}`}>
                          <span className="w-6 shrink-0 text-center text-2xl text-white/70 max-sm:hidden">{i + 1}</span>
                          <div className="relative aspect-video w-28 shrink-0 overflow-hidden rounded bg-[#2a2a2a] md:w-36">
                            <Cover src={thumb} title={l.title} size="none" loading="lazy" className="h-full w-full" />
                            {!locked && (
                              <span className="absolute inset-0 grid place-items-center bg-black/30 text-2xl opacity-0 transition group-hover:opacity-100">▶</span>
                            )}
                            {done && <span className="absolute inset-x-0 bottom-0 h-1 bg-[#ef4444]" />}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-start justify-between gap-3">
                              <h3 className="text-[16px] font-bold leading-snug">{l.title}</h3>
                              <span className="shrink-0 text-[13px] text-white/60">
                                {done ? "✓ Visto" : isNext ? "Te toca" : !l.published ? "Oculto" : ""}
                              </span>
                            </div>
                            {l.content && <p className="mt-1 line-clamp-2 text-[14px] leading-relaxed text-white/70 max-sm:hidden">{excerpt(l.content, 200)}</p>}
                          </div>
                        </div>
                      );
                      return (
                        <li key={l.id}>
                          {locked ? (
                            <div className="cursor-not-allowed opacity-60">{row}</div>
                          ) : (
                            <Link href={`/ver/${l.id}`} className="group block">
                              {row}
                            </Link>
                          )}
                        </li>
                      );
                    })}
                  </ol>
                ),
              }))}
            />
          )}

          {/* Similares */}
          {similar.length > 0 && (
            <div>
              <h2 className="mb-5 text-2xl font-bold">Similares</h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3">
                {similar.map((s) => (
                  <Link
                    key={s.id}
                    href={`/classroom?serie=${s.id}`}
                    scroll={false}
                    className="group overflow-hidden rounded-md bg-[#2f2f2f] transition hover:bg-[#3a3a3a]"
                  >
                    <div className="relative aspect-[1.87] overflow-hidden">
                      <Cover src={s.cover} title={s.title} size="none" loading="lazy" className="h-full w-full transition duration-500 group-hover:scale-105" />
                      <span className="absolute right-2 top-2 rounded bg-black/60 px-2 py-0.5 text-[13px] font-medium">
                        {s.total === 0 ? "Próximamente" : `${s.total} ${s.total === 1 ? "episodio" : "episodios"}`}
                      </span>
                    </div>
                    <div className="p-4">
                      <h3 className="line-clamp-2 font-bold leading-snug">{s.title}</h3>
                      {s.description && <p className="mt-2 line-clamp-3 text-[14px] leading-relaxed text-white/70 max-sm:hidden">{s.description}</p>}
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </SeriesModalShell>
  );
}
