"use client";

import Link from "next/link";
import { type ReactNode } from "react";
import Cover from "@/components/ui/Cover";
import MobileHead from "@/components/ui/MobileHead";
import Go from "@/components/ui/Go";
import SubHead from "@/components/ui/SubHead";
import { useSub } from "@/components/ui/use-sub";
import { LockIcon } from "@/components/ui/icons";
import type { CourseCard as Course } from "@/lib/courses/queries";
import { lockLabel } from "@/lib/courses/course-lock";
import { formalTitle } from "@/lib/core/text";

type Item = Course & { locked: boolean };

const slug = (name: string) => name.toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/**
 * Los cursos en el móvil (maqueta B de Pau, «menos cosas por pantalla»): arriba «Tus cursos, / Aprender» y el curso por
 * el que seguir en grande; debajo, los apartados como una lista de filas (nombre, «N cursos» y flecha). Al tocar un
 * apartado se abre OTRA pantalla (?apartado=…) con sus cursos; así no se ven 30 cursos de golpe.
 * Al tocar un curso se entra directamente; si está cerrado, sale su ventana, que dice por qué.
 */
export default function CourseListMobile({
  next,
  groups,
  onLocked,
  toolbar,
}: {
  next: Item | undefined;
  groups: { name: string; items: Item[]; apps?: boolean }[];
  onLocked: (c: Item) => void;
  /** Cambiar de vista (Ilustrada, Cine, Plan de estudios) y, al admin, ordenar: discreto, al final */
  toolbar?: ReactNode;
}) {
  const [sub, openSub, closeSub] = useSub("apartado");
  const open = sub ? groups.find((g) => slug(g.name) === sub) : undefined;

  if (open)
    return (
      <div className="px-1 sm:hidden" data-tour-shelf={open.name}>
        <SubHead title={open.name} sub={count(open.items.length)} onBack={closeSub} />
        <ul className="space-y-2.5">
          {open.items.map((c) => (
            <li key={c.id}>
              <Row c={c} onLocked={onLocked} />
            </li>
          ))}
        </ul>
      </div>
    );

  return (
    <div className="px-1 sm:hidden">
      <MobileHead eyebrow="Tus cursos," title="Aprender" />

      {next && <Hero c={next} />}

      <h2 className="mt-8 [font-size:20px] font-extrabold leading-tight tracking-[-0.01em] text-[#14161f]">Apartados</h2>
      <ul className="mt-3 overflow-hidden rounded-[28px] bg-white">
        {groups.map((g, i) => {
          const done = g.items.length > 0 && g.items.every((c) => c.total > 0 && c.done >= c.total);
          return (
            <li key={g.name} id={`fila-${slug(g.name)}`} data-tour-shelf={g.name} className={i > 0 ? "border-t border-black/[.06]" : ""}>
              <button type="button" onClick={() => openSub(slug(g.name))} className="flex min-h-[68px] w-full items-center gap-3 py-2.5 pl-5 pr-3.5 text-left active:bg-black/[.03]">
                <span className="min-w-0 flex-1">
                  <span className="block truncate [font-size:18px] font-bold leading-snug text-[#14161f]">{g.name}</span>
                  <span className={`block [font-size:15px] ${done ? "font-bold text-[#1fb578]" : "text-[#6b7080]"}`}>{done ? "✓ Terminado" : count(g.items.length)}</span>
                </span>
                <Go />
              </button>
            </li>
          );
        })}
      </ul>

      {toolbar && (
        <div className="mt-10">
          <p className="mb-2 [font-size:15px] font-medium text-[#6b7080]">Ver los cursos como</p>
          {toolbar}
        </div>
      )}
    </div>
  );
}

const count = (n: number) => (n === 1 ? "1 curso" : `${n} cursos`);

/** El curso por el que seguir: portada 16:9 entera, nombre, cómo vas y «Seguir» naranja liso (sin relieve ni sombra). */
function Hero({ c }: { c: Item }) {
  const started = c.done > 0;
  const finished = c.total > 0 && c.done >= c.total;
  const pct = c.total ? Math.round((c.done / c.total) * 100) : 0;
  return (
    <section className="rounded-[28px] bg-white p-3">
      <Link href={`/classroom/${c.id}`} aria-hidden tabIndex={-1} className="block overflow-hidden rounded-[20px] bg-black/[.04]">
        <Cover src={c.cover} title={c.title} size="lg" loading="eager" className="aspect-[16/9] w-full" />
      </Link>
      {/* Con la letra del teléfono muy grande (menos de 300 px), el botón baja debajo: el nombre se cortaba en «Em-piez…» */}
      <div className="flex items-center gap-3 px-1.5 pb-1 pt-3 max-[300px]:flex-wrap">
        <div className="min-w-0 flex-1">
          <p className="line-clamp-2 [font-size:21px] font-extrabold leading-tight tracking-[-0.01em] text-[#14161f] [overflow-wrap:break-word] hyphens-auto">{formalTitle(c.title)}</p>
          <p className="mt-0.5 [font-size:16px] text-[#6b7080]">
            {started ? `${c.done} de ${c.total} lecciones` : c.total ? `${c.total} lecciones` : "Empieza por aquí"}
          </p>
          {started && !finished && (
            <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-[#ececf2]">
              <span className="block h-full rounded-full bg-[#1fb578]" style={{ width: `${Math.max(4, pct)}%` }} />
            </span>
          )}
        </div>
        <Link
          href={`/classroom/${c.id}`}
          className="flex min-h-[52px] shrink-0 items-center justify-center rounded-full bg-[#ff7d2e] px-6 [font-size:18px] font-extrabold text-white active:bg-[#e86a1c] max-[300px]:w-full"
        >
          {finished ? "Repasar" : started ? "Seguir" : "Empezar"}
        </Link>
      </div>
    </section>
  );
}

/** Una fila: miniatura 16:9 entera, el nombre, cómo vas y la flecha naranja (o el candado si está cerrado). */
function Row({ c, onLocked }: { c: Item; onLocked: (c: Item) => void }) {
  const finished = c.total > 0 && c.done >= c.total;
  const state = c.locked
    ? lockLabel(c, true)
    : finished
      ? "Terminado"
      : c.done > 0
        ? `${c.done} de ${c.total} lecciones`
        : c.total
          ? `${c.total} lecciones`
          : "Próximamente";
  const inner = (
    <>
      <span className="relative block w-[112px] shrink-0 overflow-hidden rounded-[14px] bg-black/[.05]">
        <Cover src={c.cover} title={c.title} size="xs" loading="lazy" className="aspect-[16/9] w-full" />
        {c.locked && (
          <span className="absolute inset-0 grid place-items-center bg-black/45 text-white">
            <LockIcon className="h-5 w-5" />
          </span>
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 [font-size:17px] font-bold leading-snug text-[#14161f] [overflow-wrap:break-word] hyphens-auto">{formalTitle(c.title)}</span>
        <span className={`mt-0.5 block truncate [font-size:15px] ${finished && !c.locked ? "font-bold text-[#1fb578]" : "text-[#6b7080]"}`}>
          {!c.published && "Oculto · "}
          {state}
        </span>
      </span>
      {!c.locked && <Go />}
    </>
  );
  const cls = "flex min-h-[84px] w-full items-center gap-3.5 rounded-[24px] bg-white py-2.5 pl-2.5 pr-3.5 text-left active:bg-white/70";
  return c.locked ? (
    <button type="button" onClick={() => onLocked(c)} className={cls}>
      {inner}
    </button>
  ) : (
    <Link prefetch={false} href={`/classroom/${c.id}`} className={cls}>
      {inner}
    </Link>
  );
}
