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
 * luego el curso por el que seguir a lo grande; y debajo, una fila por apartado con sus portadas, que se desliza de lado.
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
            className="flex min-h-12 shrink-0 items-center whitespace-nowrap rounded-full bg-black/[.06] px-4 text-[16px] font-semibold text-ink active:bg-black/[.12]"
          >
            {g.name}
          </a>
        ))}
      </nav>

      {next && <Hero c={next} />}

      <div className="mt-7 space-y-7">
        {groups.map((g) => {
          const done = g.items.length > 0 && g.items.every((c) => c.total > 0 && c.done >= c.total);
          return (
            <section key={g.name} id={slug(g.name)} data-tour-shelf={g.name} className="scroll-mt-20">
              <h2 className="flex items-baseline gap-2 text-[22px] font-bold leading-tight tracking-[-0.02em]">
                {g.name}
                {done && <span className="text-[16px] font-semibold text-[#1a7f37]">✓ Terminado</span>}
              </h2>
              <ul className="no-scrollbar -mx-4 mt-3 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4">
                {g.items.map((c) => (
                  <li key={c.id} className="w-[56%] shrink-0 snap-start">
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

/** El curso por el que seguir: portada grande, el título, cómo vas y un botón blanco ancho. */
function Hero({ c }: { c: Item }) {
  const started = c.done > 0;
  const pct = c.total ? Math.round((c.done / c.total) * 100) : 0;
  return (
    <section className="mt-4 overflow-hidden rounded-[26px] bg-[#141414] text-white">
      <Link href={`/classroom/${c.id}`} className="relative block" aria-hidden tabIndex={-1}>
        <Cover src={c.cover} title={c.title} size="lg" loading="eager" className="aspect-[4/3] w-full [@media(max-height:620px)]:aspect-[16/9]" />
        <span className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-[#141414] to-transparent" />
      </Link>
      <div className="relative -mt-16 px-5 pb-5">
        <h2 className="text-balance text-[28px] font-bold leading-[1.08] tracking-[-0.03em] [overflow-wrap:anywhere]">{c.title}</h2>
        <p className="mt-2 text-[17px] font-medium text-white/80">
          {started ? `${c.done} de ${c.total} lecciones` : c.total ? `${c.total} lecciones` : "Empieza por aquí"}
        </p>
        {started && (
          <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-white/20">
            <div className="h-full rounded-full bg-white" style={{ width: `${Math.max(3, pct)}%` }} />
          </div>
        )}
        <Link
          href={`/classroom/${c.id}`}
          className="mt-4 flex min-h-[58px] w-full items-center justify-center gap-2.5 rounded-full bg-white px-4 text-[19px] font-bold text-black active:bg-white/85"
        >
          <span aria-hidden>▶</span> {started ? "Continuar" : "Empezar"}
        </Link>
      </div>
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
      <span className="relative block aspect-[16/9] overflow-hidden rounded-[14px] bg-black/[.05]">
        <Cover src={c.cover} title={c.title} size="sm" loading="lazy" className="h-full w-full" />
        {!c.locked && !finished && badge && (
          <span className="absolute left-2 top-2 rounded-full px-2.5 py-1 text-[14px] font-bold leading-none" style={{ background: badge.bg, color: badge.fg }}>
            {badge.label}
          </span>
        )}
        {finished && (
          <span className="absolute left-2 top-2 rounded-full bg-[#1a7f37] px-2.5 py-1 text-[14px] font-bold leading-none text-white">✓ Hecho</span>
        )}
        {!c.published && <span className="absolute bottom-2 left-2 rounded-full bg-black/70 px-2.5 py-1 text-[14px] font-bold leading-none text-white">Oculto</span>}
        {c.locked && (
          <span className="absolute inset-0 grid place-items-center bg-black/55 text-white">
            <LockIcon className="h-8 w-8" />
          </span>
        )}
        {pct > 0 && !finished && (
          <span className="absolute inset-x-0 bottom-0 h-[5px] bg-black/40">
            <span className="block h-full bg-white" style={{ width: `${pct}%` }} />
          </span>
        )}
      </span>
      <span className="mt-2 line-clamp-2 block text-[17px] font-semibold leading-snug [overflow-wrap:anywhere]">{c.title}</span>
      {c.locked && <span className="block text-[16px] text-ink-2">{lockLabel(c, true)}</span>}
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
