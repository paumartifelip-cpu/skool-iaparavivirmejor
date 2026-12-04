"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { sounds } from "@/lib/fx";
import type { CourseCard as Course } from "@/lib/queries";
import { LockIcon } from "./icons";

type Item = Course & { locked: boolean };
type Filter = "todos" | "curso" | "nuevo" | "hecho";

const pctOf = (c: Course) => (c.total ? Math.round((c.done / c.total) * 100) : 0);
const stateOf = (c: Course): Exclude<Filter, "todos"> => (c.total > 0 && c.done >= c.total ? "hecho" : c.done > 0 ? "curso" : "nuevo");

/**
 * Vista ilustrada de los cursos, como la biblioteca de una consola:
 * arriba el curso elegido a lo grande; al pasar por cada portada, cambia.
 */
export default function CourseConsole({ courses, toolbar, footer }: { courses: Item[]; toolbar: React.ReactNode; footer?: React.ReactNode }) {
  const [filter, setFilter] = useState<Filter>("todos");
  // Al entrar: el curso que tienes a medias (o el primero que puedes empezar)
  const start = useMemo(
    () => courses.find((c) => !c.locked && stateOf(c) === "curso") ?? courses.find((c) => !c.locked && stateOf(c) === "nuevo") ?? courses[0],
    [courses],
  );
  const [focusId, setFocusId] = useState<string | null>(null);
  const focus = courses.find((c) => c.id === focusId) ?? start;
  const shown = filter === "todos" ? courses : courses.filter((c) => stateOf(c) === filter);
  const count = (f: Exclude<Filter, "todos">) => courses.filter((c) => stateOf(c) === f).length;
  const finished = count("hecho");

  function hover(c: Item) {
    if (c.id === focus?.id) return;
    setFocusId(c.id);
    sounds.pop();
  }

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[13px] font-semibold uppercase tracking-[.22em] text-[#5eb0ff]">Tus cursos</p>
          <p className="mt-1 text-[15px] text-white/60">
            {finished} de {courses.length} terminados · cada curso terminado te da su cromo
          </p>
        </div>
        {toolbar}
      </div>

      {focus && <Showcase c={focus} />}

      {/* Pestañas de biblioteca */}
      <nav className="mt-9 flex gap-6 overflow-x-auto border-b border-white/10 [scrollbar-width:none]">
        {(
          [
            ["todos", "Todos", courses.length],
            ["curso", "Empezados", count("curso")],
            ["nuevo", "Sin empezar", count("nuevo")],
            ["hecho", "Terminados", finished],
          ] as [Filter, string, number][]
        ).map(([f, label, n]) => (
          <button
            key={f}
            onClick={() => (setFilter(f), sounds.pop())}
            className={`relative shrink-0 pb-3 text-[16px] font-semibold transition ${filter === f ? "text-white" : "text-white/50 hover:text-white/80"}`}
          >
            {label} <span className="text-[13px] text-white/40">{n}</span>
            {filter === f && <span className="absolute inset-x-0 -bottom-px h-[3px] rounded-full bg-white shadow-[0_0_12px_rgba(255,255,255,.8)]" />}
          </button>
        ))}
      </nav>

      {shown.length === 0 ? (
        <p className="mt-8 rounded-[22px] bg-white/[.05] p-10 text-center text-white/60 ring-1 ring-white/10">No hay cursos aquí todavía.</p>
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((c) => {
            const pct = pctOf(c);
            const tile = (
              <>
                <div className="relative aspect-[16/9] overflow-hidden rounded-[18px] bg-white/[.06]">
                  {c.cover && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={c.cover} alt="" draggable={false} className="h-full w-full object-cover" />
                  )}
                  {c.locked && (
                    <div className="absolute inset-0 grid place-items-center bg-black/60 text-white">
                      <span className="flex flex-col items-center gap-1 text-[14px] font-medium">
                        <LockIcon className="h-7 w-7" />
                        {c.access === "level" ? `Nivel ${c.min_level}` : "Privado"}
                      </span>
                    </div>
                  )}
                  {stateOf(c) === "hecho" && <span className="absolute right-3 top-3 rounded-full bg-[#34c759] px-2.5 py-1 text-[12px] font-bold text-white">✓ Terminado</span>}
                  {!c.published && <span className="absolute left-3 top-3 rounded-full bg-black/70 px-2.5 py-1 text-[12px] font-semibold text-white">Oculto</span>}
                  {/* Progreso, en el borde de abajo de la portada */}
                  {pct > 0 && pct < 100 && (
                    <span className="absolute inset-x-0 bottom-0 h-[5px] bg-black/40">
                      <span className="block h-full bg-[#5eb0ff]" style={{ width: `${pct}%` }} />
                    </span>
                  )}
                </div>
                <p className="mt-3 truncate px-1 text-[16px] font-semibold">{c.title}</p>
                <p className="px-1 text-[13px] text-white/50">
                  {c.total ? (pct > 0 ? `${c.done} de ${c.total} lecciones` : `${c.total} lecciones`) : "Próximamente"}
                </p>
              </>
            );
            return c.locked ? (
              <div key={c.id} onMouseEnter={() => hover(c)} data-on={c.id === focus?.id} className="game-tile cursor-not-allowed rounded-[18px]">
                {tile}
              </div>
            ) : (
              <Link
                key={c.id}
                href={`/classroom/${c.id}`}
                onMouseEnter={() => hover(c)}
                onFocus={() => hover(c)}
                data-on={c.id === focus?.id}
                className="game-tile block rounded-[18px]"
              >
                {tile}
              </Link>
            );
          })}
        </div>
      )}

      {footer && <div className="mt-12">{footer}</div>}
    </div>
  );
}

/** El curso elegido a lo grande, como la portada del juego en la consola. */
function Showcase({ c }: { c: Item }) {
  const pct = pctOf(c);
  const st = stateOf(c);
  const cta = c.locked ? null : st === "hecho" ? "Repasar" : st === "curso" ? "Continuar" : "Empezar";
  return (
    <section className="relative min-h-[440px] overflow-hidden rounded-[32px] ring-1 ring-white/10">
      {c.cover && (
        // eslint-disable-next-line @next/next/no-img-element
        <img key={c.id} src={c.cover} alt="" className="album-bg absolute inset-0 h-full w-full scale-110 object-cover" style={{ filter: "blur(30px) saturate(1.25) brightness(.8)" }} />
      )}
      <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(7,10,23,.96)_0%,rgba(7,10,23,.75)_45%,rgba(7,10,23,.3)_100%)]" />
      <div className="relative grid min-h-[440px] items-center gap-8 p-8 sm:p-12 lg:grid-cols-[1fr_minmax(0,500px)]">
        <div key={c.id} className="cr-rise min-w-0">
          <p className="text-[13px] font-semibold uppercase tracking-[.22em] text-[#5eb0ff]">
            {st === "curso" ? "Sigue donde lo dejaste" : st === "hecho" ? "✓ Curso terminado" : c.locked ? "Bloqueado" : "Curso"}
            {c.shelf ? ` · ${c.shelf}` : ""}
          </p>
          <h1 className="mt-3 text-[36px] font-bold leading-[1.04] tracking-[-0.035em] sm:text-[48px]">{c.title}</h1>
          {c.description && <p className="mt-3 line-clamp-3 max-w-[560px] text-[17px] leading-relaxed text-white/75">{c.description}</p>}

          {c.total > 0 && (
            <div className="mt-6 max-w-[440px]">
              <div className="flex justify-between text-[14px] text-white/70">
                <span>{pct > 0 ? `${pct} % hecho` : "Aún no lo has empezado"}</span>
                <b className="text-white">
                  {c.done} / {c.total} lecciones
                </b>
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/15">
                <div className="h-full rounded-full bg-[linear-gradient(90deg,#5eb0ff,#c4a6ff)]" style={{ width: `${pct}%` }} />
              </div>
            </div>
          )}

          <div className="mt-7 flex flex-wrap items-center gap-4">
            {cta ? (
              <Link href={`/classroom/${c.id}`} className="game-cta rounded-full px-8 py-3 text-[17px] font-semibold transition hover:scale-[1.03]">
                ▶ {cta}
              </Link>
            ) : (
              <span className="flex items-center gap-2 rounded-full bg-white/10 px-5 py-3 text-[15px]">
                <LockIcon className="h-4 w-4" /> {c.access === "level" ? `Se desbloquea en el nivel ${c.min_level}` : "Curso privado"}
              </span>
            )}
            {c.card_name && c.card_active ? (
              <span className="flex items-center gap-3 rounded-full bg-white/[.08] py-1.5 pl-1.5 pr-4 text-[14px] ring-1 ring-white/10">
                {c.card_image && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={c.card_image}
                    alt=""
                    className="h-10 w-10 rounded-full object-cover"
                    style={{ objectPosition: `50% ${c.card_focus ?? 30}%`, filter: st === "hecho" ? undefined : "blur(3px) grayscale(.4)" }}
                  />
                )}
                <span>
                  <span className="block text-[12px] text-white/55">{st === "hecho" ? "Tu cromo" : "Al terminarlo ganas"}</span>
                  <b>{st === "hecho" ? c.card_name : "Un cromo nuevo 🎴"}</b>
                </span>
              </span>
            ) : null}
          </div>
        </div>

        {c.cover && (
          <div key={`i${c.id}`} className="cr-rise hidden overflow-hidden rounded-[24px] shadow-[0_40px_90px_-20px_rgba(0,0,0,.7)] ring-1 ring-white/15 lg:block">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={c.cover} alt="" className="aspect-[16/9] w-full object-cover" />
          </div>
        )}
      </div>
    </section>
  );
}
