"use client";

import Link from "next/link";
import { useRef, useState, type ReactNode } from "react";
import Cover from "@/components/ui/Cover";
import Go from "@/components/ui/Go";
import { DeskHead } from "@/components/ui/MobileHead";
import { LockIcon } from "@/components/ui/icons";
import AppCircles from "@/components/courses/AppCircles";
import { sounds } from "@/lib/core/fx";
import { lockLabel } from "@/lib/courses/course-lock";
import type { CourseCard as Course } from "@/lib/courses/queries";
import { formalTitle } from "@/lib/core/text";

type Item = Course & { locked: boolean };
type Group = { name: string; items: Item[]; apps?: boolean };

/**
 * Cursos en el ordenador (propuesta 3, elegida por Pau el 17-12-2026): el curso por el que seguir arriba y, debajo,
 * dos columnas: a la izquierda la lista de apartados (como el móvil); a la derecha, las portadas grandes del elegido.
 * Solo sale en el ordenador con la maqueta B (pc-only-block); el móvil no cambia.
 */
export default function CourseDesk({
  next,
  groups,
  onOpen,
  toolbar,
}: {
  next: Item | undefined;
  groups: Group[];
  onOpen: (c: Item) => void;
  toolbar?: ReactNode;
}) {
  return (
    <div className="pc-only-block">
      <div className="flex flex-wrap items-end justify-between gap-x-6">
        <DeskHead eyebrow="Tus cursos," title="Aprender" />
        {toolbar && <div className="mb-10 shrink-0">{toolbar}</div>}
      </div>
      <V3 next={next} groups={groups} onOpen={onOpen} />
    </div>
  );
}

type P = { next: Item | undefined; groups: Group[]; onOpen: (c: Item) => void };

const count = (n: number, apps?: boolean) => (apps ? (n === 1 ? "1 app" : `${n} apps`) : n === 1 ? "1 curso" : `${n} cursos`);
const isDone = (c: Course) => c.total > 0 && c.done >= c.total;
const allDone = (g: Group) => g.items.length > 0 && g.items.every(isDone);

/** Título tranquilo de cada apartado: «Gemini · 6 cursos» (o «✓ Terminado» en verde y con la marca). */
function GroupTitle({ g, size = 26, chip = true }: { g: Group; size?: number; chip?: boolean }) {
  return (
    <h2 className="font-extrabold leading-tight tracking-[-0.015em] text-[#14161f]" style={{ fontSize: size }}>
      {g.name}
      <span className="whitespace-nowrap font-medium text-[#6b7080]"> · {count(g.items.length, g.apps)}</span>
      {chip && allDone(g) && <span className="ml-3 whitespace-nowrap align-middle text-[16px] font-bold text-[#1a9e68]">✓ Terminado</span>}
    </h2>
  );
}

/* ---------- El curso por el que seguir ---------- */

function Hero({ c, small = false, mid = false }: { c: Item; small?: boolean; mid?: boolean }) {
  const started = c.done > 0;
  const finished = isDone(c);
  const pct = c.total ? Math.round((c.done / c.total) * 100) : 0;
  const cta = finished ? "Repasar" : started ? "Seguir" : "Empezar";
  return (
    <section className={`grid items-center rounded-[28px] bg-white p-3 ${small ? "grid-cols-[240px_minmax(0,1fr)_auto] gap-6 pr-6" : mid ? "grid-cols-[400px_minmax(0,1fr)] gap-9 pr-10" : "grid-cols-[minmax(0,500px)_minmax(0,1fr)] gap-10 pr-10"}`}>
      <Link href={`/classroom/${c.id}`} aria-hidden tabIndex={-1} className="block overflow-hidden rounded-[20px] bg-black/[.04]">
        <Cover src={c.cover} title={c.title} size="lg" loading="eager" className="aspect-[16/9] w-full" />
      </Link>
      <div className="min-w-0">
        <p className={`${small ? "text-[15px]" : "text-[17px]"} font-medium text-[#6b7080]`}>
          {started && !finished ? "Sigue donde lo dejaste" : finished ? "Ya lo terminaste" : "Empieza por aquí"}
          {c.shelf ? ` · ${c.shelf}` : ""}
        </p>
        <p className={`${small ? "mt-0.5 text-[26px]" : mid ? "mt-1 text-[32px]" : "mt-1 text-[38px]"} line-clamp-2 font-extrabold leading-[1.08] tracking-[-0.02em] text-[#14161f]`}>{formalTitle(c.title)}</p>
        {!small && c.description && <p className="mt-2 line-clamp-2 max-w-[560px] text-[18px] leading-relaxed text-[#4b5060]">{c.description}</p>}
        <div className={small ? "mt-2 max-w-[420px]" : mid ? "mt-3 max-w-[440px]" : "mt-5 max-w-[440px]"}>
          <p className="text-[16px] text-[#4b5060]">{started ? `${c.done} de ${c.total} lecciones` : c.total ? `${c.total} lecciones` : "Próximamente"}</p>
          {started && !finished && (
            <span className="mt-2 block h-2 overflow-hidden rounded-full bg-[#ececf2]">
              <span className="block h-full rounded-full bg-[#1fb578]" style={{ width: `${Math.max(4, pct)}%` }} />
            </span>
          )}
        </div>
        {!small && (
          <Link href={`/classroom/${c.id}`} className={`${mid ? "mt-5" : "mt-7"} inline-flex min-h-[56px] items-center justify-center rounded-full bg-[#ff6a1a] px-10 text-[19px] font-extrabold text-white hover:bg-[#f05f10]`}>
            {cta}
          </Link>
        )}
      </div>
      {small && (
        <Link href={`/classroom/${c.id}`} className="inline-flex min-h-[52px] items-center justify-center rounded-full bg-[#ff6a1a] px-8 text-[18px] font-extrabold text-white hover:bg-[#f05f10]">
          {cta}
        </Link>
      )}
    </section>
  );
}

/* ---------- Una portada ---------- */

function Tile({ c, onOpen, eager = false }: { c: Item; onOpen: (c: Item) => void; eager?: boolean }) {
  const finished = isDone(c);
  const pct = c.total ? Math.round((c.done / c.total) * 100) : 0;
  const state = c.locked
    ? lockLabel(c, true)
    : finished
      ? "✓ Terminado"
      : c.done > 0
        ? `${c.done} de ${c.total} lecciones`
        : c.total
          ? `${c.total} lecciones`
          : "Próximamente";
  return (
    <button
      type="button"
      onClick={() => onOpen(c)}
      onMouseEnter={() => sounds.pop()}
      className="group flex h-full w-full flex-col rounded-[24px] bg-white p-2.5 text-left outline-none ring-[#ff6a1a] transition hover:ring-[3px] focus-visible:ring-[3px]"
    >
      <span className="relative block overflow-hidden rounded-[18px] bg-black/[.04]">
        <Cover src={c.cover} title={c.title} draggable={false} loading={eager ? "eager" : "lazy"} className="aspect-[16/9] w-full" />
        {c.locked && (
          <span className="absolute inset-0 grid place-items-center bg-black/55 text-white">
            <LockIcon className="h-8 w-8" />
          </span>
        )}
        {!c.published && <span className="absolute left-3 top-3 rounded-full bg-black/70 px-2.5 py-1 text-[13px] font-semibold text-white">Oculto</span>}
        {/* Cómo vas: una barra verde en el borde de abajo de la portada */}
        {pct > 0 && pct < 100 && !c.locked && (
          <span className="absolute inset-x-0 bottom-0 block h-[7px] bg-black/35">
            <span className="block h-full bg-[#1fb578]" style={{ width: `${Math.max(4, pct)}%` }} />
          </span>
        )}
      </span>
      <span className="flex flex-1 items-center gap-3 px-1.5 pb-1 pt-3">
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 text-[17px] font-bold leading-snug text-[#14161f] [overflow-wrap:break-word]">{formalTitle(c.title)}</span>
          <span className={`mt-0.5 block truncate text-[15px] ${finished && !c.locked ? "font-bold text-[#1a9e68]" : "text-[#6b7080]"}`}>{state}</span>
        </span>
        {!c.locked && <Go />}
      </span>
    </button>
  );
}

function Apps({ g, onOpen }: { g: Group; onOpen: (c: Item) => void }) {
  return <AppCircles apps={g.items} onOpen={(id) => onOpen(g.items.find((a) => a.id === id)!)} />;
}

/* ---------- 1: portadas por apartados ---------- */

function V3({ next, groups, onOpen }: P) {
  const first = groups.find((g) => next && g.items.some((c) => c.id === next.id)) ?? groups[0];
  const [sel, setSel] = useState(first?.name);
  // Las portadas se quedan fijas a la vista mientras bajas por la lista (Pau: «los de abajo… como están arriba, no se ven»)
  const covers = useRef<HTMLDivElement>(null);
  const pick = (name: string) => {
    setSel(name);
    sounds.pop();
    covers.current?.scrollTo({ top: 0 });
  };
  const g = groups.find((x) => x.name === sel) ?? first;
  return (
    <>
      {next && <Hero c={next} small />}
      <div className="mt-10 grid grid-cols-[minmax(230px,320px)_minmax(0,1fr)] items-start gap-6 xl:gap-8">
        <div>
          <h2 className="mb-3 text-[24px] font-extrabold leading-tight text-[#14161f]">Apartados</h2>
          <ul className="overflow-hidden rounded-[28px] bg-white">
            {groups.map((x, i) => {
              const on = x.name === g?.name;
              const done = allDone(x);
              return (
                <li key={x.name} data-tour-shelf={x.name} className={i > 0 ? "border-t border-black/[.06]" : ""}>
                  <button
                    type="button"
                    onClick={() => pick(x.name)}
                    className={`flex min-h-[64px] w-full items-center outline-none focus-visible:bg-[#fff1e8] gap-3 py-2 pl-5 pr-3 text-left ${on ? "bg-[#fff1e8]" : "hover:bg-black/[.025]"}`}
                  >
                    <span className="min-w-0 flex-1">
                      <span className={`block truncate text-[18px] font-bold leading-snug ${on ? "text-[#b23c05]" : "text-[#14161f]"}`}>{x.name}</span>
                      <span className={`block text-[15px] ${done ? "font-bold text-[#1a9e68]" : "text-[#6b7080]"}`}>{done ? "✓ Terminado" : count(x.items.length, x.apps)}</span>
                    </span>
                    {on ? (
                      <span aria-hidden className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#ff6a1a] text-white">
                        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round">
                          <path d="m9.5 6 6 6-6 6" />
                        </svg>
                      </span>
                    ) : (
                      <Go />
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
        {g && (
          <div ref={covers} key={g.name} className="sticky top-[96px] max-h-[calc(100vh-112px)] -mx-2 overflow-y-auto overscroll-contain px-2 pb-2 pt-1 [scrollbar-width:thin]">
            <div className="mb-4 flex min-h-[31px] items-end">
              <GroupTitle g={g} size={24} />
            </div>
            {g.apps ? (
              <div className="rounded-[28px] bg-white p-8">
                <Apps g={g} onOpen={onOpen} />
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
                {g.items.map((c) => (
                  <Tile key={c.id} c={c} onOpen={onOpen} eager />
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </>
  );
}
