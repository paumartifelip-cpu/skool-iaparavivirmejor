"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import WatchlistButton from "@/components/courses/cinema/WatchlistButton";
import { levelName } from "@/lib/rewards/levels";

export type Preview = {
  courseId: string;
  title: string;
  cover: string | null;
  playHref: string;
  infoHref: string;
  inList: boolean;
  pct: number;
  episodes: number;
  badge: string | null;
  shelf: string | null;
  level: number | null;
};

const OPEN_DELAY = 550;
const GROW = 1.4;

/**
 * Tarjeta de la vista Cine con vista previa: al dejar el ratón encima un momento, crece por encima de la fila
 * con botones para ver, guardar en «Mi lista» o abrir la ficha. Solo en pantallas con ratón.
 */
export default function PreviewCard({ preview, className, children }: { preview: Preview | null; className: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [box, setBox] = useState<{ left: number; top: number; width: number; origin: string } | null>(null);
  const [shown, setShown] = useState(false);

  const close = () => {
    clearTimeout(timer.current);
    setShown(false);
    setBox(null);
  };
  const enter = () => {
    if (!preview || !matchMedia("(hover: hover) and (min-width: 1024px)").matches) return;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const r = ref.current?.getBoundingClientRect();
      if (!r) return;
      const width = r.width * GROW;
      const ideal = r.left - (width - r.width) / 2;
      const left = Math.min(Math.max(ideal, 12), window.innerWidth - width - 12);
      const origin = left > ideal ? "left" : left < ideal ? "right" : "center";
      setBox({ left, top: r.top - r.height * 0.3, width, origin });
      requestAnimationFrame(() => setShown(true));
    }, OPEN_DELAY);
  };

  // Al desplazarse (la página o la fila) la vista previa se cierra.
  useEffect(() => {
    if (!box) return;
    const onScroll = () => {
      clearTimeout(timer.current);
      setShown(false);
      setBox(null);
    };
    window.addEventListener("scroll", onScroll, { capture: true, passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll, { capture: true });
      window.removeEventListener("resize", onScroll);
    };
  }, [box]);
  useEffect(() => () => clearTimeout(timer.current), []);

  return (
    <div ref={ref} className={className} onPointerEnter={enter} onPointerLeave={() => !box && clearTimeout(timer.current)}>
      {children}
      {box &&
        preview &&
        createPortal(
          <div
            onPointerLeave={close}
            onClick={close}
            style={{ left: box.left, top: box.top, width: box.width, transformOrigin: `${box.origin} center` }}
            className={`fixed z-40 overflow-hidden rounded-lg bg-[#181818] text-white shadow-[0_8px_40px_rgba(0,0,0,0.75)] transition duration-200 ease-out ${
              shown ? "scale-100 opacity-100" : "scale-[0.72] opacity-0"
            }`}
          >
            <Link href={preview.infoHref} scroll={false} className="relative block aspect-[1.87] bg-[#2a2a2a]">
              {preview.cover ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={preview.cover} alt="" className="h-full w-full object-cover" />
              ) : (
                <span className="grid h-full place-items-center p-4 text-center text-lg font-black uppercase">{preview.title}</span>
              )}
              {preview.badge && <span className="absolute left-0 top-0 rounded-br-md bg-[#e11d48] px-2.5 py-1 text-[12px] font-bold">{preview.badge}</span>}
            </Link>
            <div className="space-y-3 p-4">
              <div className="flex items-center gap-2">
                <Link
                  href={preview.playHref}
                  aria-label="Ver"
                  title={preview.pct > 0 && preview.pct < 100 ? "Continuar" : "Ver"}
                  className="grid h-11 w-11 place-items-center rounded-full bg-white pl-0.5 text-[18px] text-black transition hover:bg-white/80"
                >
                  ▶
                </Link>
                {/* Guardar en «Mi lista» no cierra la vista previa. */}
                <span onClick={(e) => e.stopPropagation()}>
                  <WatchlistButton courseId={preview.courseId} inList={preview.inList} variant="round" />
                </span>
                <Link
                  href={preview.infoHref}
                  scroll={false}
                  aria-label="Más información"
                  title="Episodios y más información"
                  className="ml-auto grid h-11 w-11 place-items-center rounded-full border-2 border-white/60 bg-[#2a2a2a]/60 transition hover:border-white"
                >
                  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                    <path d="m6 9 6 6 6-6" />
                  </svg>
                </Link>
              </div>
              <p className="line-clamp-1 text-[15px] font-bold">{preview.title}</p>
              <div className="flex flex-wrap items-center gap-2 text-[13px] text-white/75">
                {preview.pct > 0 && <span className="font-bold text-[#46d369]">{preview.pct === 100 ? "Completada" : `${preview.pct} % visto`}</span>}
                <span className="rounded border border-white/40 px-1.5 text-[11px]">HD</span>
                <span>{preview.episodes === 0 ? "Próximamente" : `${preview.episodes} ${preview.episodes === 1 ? "episodio" : "episodios"}`}</span>
                {preview.level && <span className="rounded bg-[#f97316] px-1.5 text-[11px] font-bold text-white">{levelName(preview.level)}+</span>}
              </div>
              {preview.pct > 0 && preview.pct < 100 && (
                <div className="h-1 overflow-hidden rounded-full bg-white/25">
                  <div className="h-full bg-[#e50914]" style={{ width: `${preview.pct}%` }} />
                </div>
              )}
              {preview.shelf && <p className="text-[13px] text-white/90">{preview.shelf}</p>}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
