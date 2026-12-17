"use client";

import Link from "next/link";
import Cover from "@/components/ui/Cover";
import { badgeOf } from "@/lib/courses/course-badge";
import { LockIcon } from "@/components/ui/icons";
import type { CourseCard as Course } from "@/lib/courses/queries";
import { lockLabel } from "@/lib/courses/course-lock";

type Item = Course & { locked: boolean };

const slug = (name: string) => "fila-" + name.toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "-");

/**
 * Los cursos en el móvil, como una app de series: arriba, chapas para saltar a cada apartado;
 * luego el curso por el que seguir, en una tarjeta; y debajo, una fila por apartado con sus portadas, que se desliza de lado.
 * Al tocar un curso se entra directamente (en el ordenador sale antes su ventana).
 */
export default function CourseListMobile({
  next,
  groups,
  onLocked,
}: {
  next: Item | undefined;
  groups: { name: string; items: Item[]; apps?: boolean }[];
  /** Un curso cerrado no se puede abrir: se enseña su ventana, que dice por qué */
  onLocked: (c: Item) => void;
}) {
  return (
    <div className="sm:hidden">
      {/* Chapas: saltan a la fila de ese apartado */}
      <nav aria-label="Apartados" className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
        {groups.map((g) => (
          <a
            key={g.name}
            href={`#${slug(g.name)}`}
            className="flex min-h-10 shrink-0 items-center whitespace-nowrap rounded-full px-3.5 [font-size:15px] font-medium text-ink-2 ring-1 ring-black/[.1] active:bg-black/[.06]"
          >
            {g.name}
          </a>
        ))}
      </nav>

      {next && <Hero c={next} />}

      <div className="mt-9 space-y-9">
        {groups.map((g) => {
          const done = g.items.length > 0 && g.items.every((c) => c.total > 0 && c.done >= c.total);
          return (
            <section key={g.name} id={slug(g.name)} data-tour-shelf={g.name} className="scroll-mt-20">
              <h2 className="flex items-baseline gap-2 [font-size:19px] font-medium leading-tight tracking-[-0.01em]">
                {g.name}
                {done && <span className="[font-size:14px] font-normal text-[#1a7f37]">✓ Terminado</span>}
              </h2>
              <ul className="no-scrollbar -mx-4 mt-3 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4">
                {g.items.map((c) => (
                  <li key={c.id} className="w-[44%] shrink-0 snap-start">
                    <Card c={c} onLocked={onLocked} />
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}

/** El curso por el que seguir, como tarjeta: la portada pequeña a la izquierda, el nombre y cómo vas, y un botón azul. */
function Hero({ c }: { c: Item }) {
  const started = c.done > 0;
  const pct = c.total ? Math.round((c.done / c.total) * 100) : 0;
  return (
    <section className="mt-4 rounded-[22px] bg-white p-3 ring-1 ring-black/[.06]">
      <Link href={`/classroom/${c.id}`} className="flex items-center gap-3.5" aria-hidden tabIndex={-1}>
        <span className="block w-[42%] max-w-[170px] shrink-0 overflow-hidden rounded-[14px] bg-black/[.04]">
          <Cover src={c.cover} title={c.title} size="lg" loading="eager" className="aspect-[16/9] w-full" />
        </span>
        <span className="min-w-0 flex-1 py-1">
          <span className="line-clamp-3 [font-size:18px] font-semibold leading-snug tracking-[-0.01em] [overflow-wrap:anywhere]">{c.title}</span>
          <span className="mt-1 block [font-size:15px] text-mute">
            {started ? `${c.done} de ${c.total} lecciones` : c.total ? `${c.total} lecciones` : "Empieza por aquí"}
          </span>
          {started && (
            <span className="mt-2 block h-1 overflow-hidden rounded-full bg-black/[.08]">
              <span className="block h-full rounded-full bg-[#0071e3]" style={{ width: `${Math.max(3, pct)}%` }} />
            </span>
          )}
        </span>
      </Link>
      <Link
        href={`/classroom/${c.id}`}
        className="mt-3 flex min-h-[50px] w-full items-center justify-center rounded-full bg-[#0071e3] px-4 [font-size:17px] font-semibold text-white active:bg-[#0060c2]"
      >
        {started ? "Continuar" : "Empezar"}
      </Link>
    </section>
  );
}

/** Una portada de la fila: la imagen, una etiqueta pequeña si hace falta y el título debajo. */
function Card({ c, onLocked }: { c: Item; onLocked: (c: Item) => void }) {
  const finished = c.total > 0 && c.done >= c.total;
  const pct = c.total ? Math.round((c.done / c.total) * 100) : 0;
  const badge = badgeOf(c.badge);
  const inner = (
    <>
      <span className="relative block aspect-[16/9] overflow-hidden rounded-[12px] bg-black/[.05]">
        <Cover src={c.cover} title={c.title} size="sm" loading="lazy" className="h-full w-full" />
        {!c.locked && !finished && badge && (
          <span className="absolute left-1.5 top-1.5 rounded-full px-2 py-[3px] [font-size:12px] font-semibold leading-none" style={{ background: badge.bg, color: badge.fg }}>
            {badge.label}
          </span>
        )}
        {finished && (
          <span className="absolute left-1.5 top-1.5 rounded-full bg-[#1a7f37] px-2 py-[3px] [font-size:12px] font-semibold leading-none text-white">✓ Hecho</span>
        )}
        {!c.published && <span className="absolute bottom-1.5 left-1.5 rounded-full bg-black/70 px-2 py-[3px] [font-size:12px] font-semibold leading-none text-white">Oculto</span>}
        {c.locked && (
          <span className="absolute inset-0 grid place-items-center bg-black/55 text-white">
            <LockIcon className="h-6 w-6" />
          </span>
        )}
        {pct > 0 && !finished && (
          <span className="absolute inset-x-0 bottom-0 h-[5px] bg-black/40">
            <span className="block h-full bg-white" style={{ width: `${pct}%` }} />
          </span>
        )}
      </span>
      <span className="mt-1.5 line-clamp-2 block [font-size:15px] font-medium leading-snug [overflow-wrap:anywhere]">{c.title}</span>
      {c.locked && <span className="block [font-size:14px] text-mute">{lockLabel(c, true)}</span>}
    </>
  );
  const cls = "block w-full text-left active:opacity-80";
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
