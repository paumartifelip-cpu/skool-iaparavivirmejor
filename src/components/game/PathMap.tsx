"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";

export type PathNode = {
  id: string;
  emoji: string;
  name: string;
  what: string;
  href: string;
  color: string;
  state: "open" | "next" | "locked";
  need: string;
  left: number;
  total: number;
  courses?: number;
};

// El camino serpentea en filas, como un tablero: todo a la vista, sin cortes
const W = 1000;
const narrowQ = "(max-width: 640px)";
const sub = (cb: () => void) => {
  const m = window.matchMedia(narrowQ);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
};

/**
 * Tu camino: todo el juego en un solo camino. Cada parada se abre aprendiendo (lecciones y cursos).
 * Lo abierto tiene color y se puede tocar; la siguiente parada brilla y dice lo que falta; lo demás, con candado.
 */
export type RankInfo = { label: string; emoji: string; color: string; next: string; mult: number; xp: number; from: number; to: number; left: number; win: number };

export default function PathMap({ steps, lessons, rank }: { steps: PathNode[]; lessons: number; rank: RankInfo }) {
  const narrow = useSyncExternalStore(sub, () => window.matchMedia(narrowQ).matches, () => false);
  const cols = narrow ? 3 : 4;
  // En el móvil las paradas ocupan más en proporción: filas más altas
  const ROW = narrow ? 470 : 210;
  const TOP = narrow ? 150 : 95;
  const next = steps.find((s) => s.state === "next");
  const done = steps.filter((s) => s.state === "open").length;

  // Posición de cada parada: filas de izquierda a derecha y de derecha a izquierda (en zigzag)
  const gap = W / cols;
  const pts = steps.map((_, i) => {
    const r = Math.floor(i / cols);
    const c = i % cols;
    return [gap / 2 + (r % 2 ? cols - 1 - c : c) * gap, TOP + r * ROW] as const;
  });
  const H = TOP + (Math.ceil(steps.length / cols) - 1) * ROW + (narrow ? 260 : 130);
  const ry = ROW / 2;
  const rx = Math.min(ry, gap / 2 - 25);
  // La carretera: rectas en cada fila y una curva al final de cada fila
  const road = (from: number, to: number) => {
    let d = `M ${pts[from][0]} ${pts[from][1]}`;
    for (let i = from + 1; i <= to; i++) {
      const [x, y] = pts[i];
      const [px, py] = pts[i - 1];
      d += py === y ? ` L ${x} ${y}` : ` A ${rx} ${ry} 0 0 ${px > W / 2 ? 1 : 0} ${x} ${y}`;
    }
    return d;
  };
  const lastOpen = steps.reduce((n, s, i) => (s.state === "open" ? i : n), 0);
  const reach = Math.min(lastOpen + (next ? 1 : 0), steps.length - 1);

  return (
    <section id="camino" className="scroll-mt-28">
      {/* Tu rango: sube toda la vida y multiplica tus premios */}
      <div className="mb-8 flex flex-wrap items-center gap-5 rounded-[26px] p-5 ring-1 ring-white/10" style={{ background: `linear-gradient(120deg, ${rank.color}33, rgba(255,255,255,.04))` }}>
        <span className="grid h-[68px] w-[68px] shrink-0 place-items-center rounded-full text-[38px] ring-2 ring-white/20" style={{ background: `radial-gradient(circle at 30% 25%, ${rank.color}, #0b1020 130%)` }}>
          {rank.emoji}
        </span>
        <div className="min-w-[220px] flex-1">
          <p className="text-[13px] font-medium uppercase tracking-[.2em] text-white/50">Tu rango</p>
          <p className="text-[24px] font-semibold leading-tight">{rank.label}</p>
          <div className="mt-2 h-2 max-w-[420px] overflow-hidden rounded-full bg-white/10">
            <span className="block h-full rounded-full" style={{ width: `${Math.round(((rank.xp - rank.from) / (rank.to - rank.from)) * 100)}%`, background: rank.color }} />
          </div>
          <p className="mt-1 text-[13px] text-white/55">
            Te faltan {rank.left} de experiencia para {rank.next} · cada lección da 10
          </p>
        </div>
        <div className="text-right">
          <p className="text-[13px] text-white/55">Tus premios</p>
          <p className="text-[30px] font-bold leading-none tabular-nums">×{rank.mult.toLocaleString("es-ES", { maximumFractionDigits: 1 })}</p>
          <p className="mt-1 text-[13px] text-white/55">Cada victoria: {rank.win} monedas</p>
        </div>
      </div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[13px] font-medium uppercase tracking-[.2em] text-white/45">Tu camino · {done} de {steps.length} abiertos</p>
          <h2 className="mt-1 text-[30px] font-semibold tracking-[-0.03em]">Aprende y se abren cosas nuevas</h2>
          <p className="mt-1 max-w-[620px] text-[15px] text-white/60">
            Cada lección que acabas te acerca a la siguiente parada del juego. Llevas {lessons} {lessons === 1 ? "lección" : "lecciones"}.
          </p>
        </div>
        {next && (
          <div className="w-full max-w-[380px] rounded-[22px] bg-white/[.06] p-4 ring-1 ring-white/10">
            <p className="text-[13px] text-white/55">Siguiente parada</p>
            <p className="mt-0.5 text-[18px] font-semibold">
              {next.emoji} {next.name}
            </p>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10">
              <span
                className="block h-full rounded-full"
                style={{ width: `${next.total ? Math.round(((next.total - next.left) / next.total) * 100) : 0}%`, background: next.color }}
              />
            </div>
            <div className="mt-2 flex items-center justify-between gap-3">
              <span className="text-[14px] text-white/70">
                {next.courses ? "Termina tu primer curso" : `Te ${next.left === 1 ? "falta 1 lección" : `faltan ${next.left} lecciones`}`}
              </span>
              <Link href="/classroom" className="ps-sel shrink-0 rounded-full vm-white px-4 py-2 text-[14px] font-semibold">
                Ir a aprender
              </Link>
            </div>
          </div>
        )}
      </div>

      <div className="relative mt-6 w-full" style={{ aspectRatio: `${W} / ${H}` }}>
        <svg className="absolute inset-0 h-full w-full" viewBox={`0 0 ${W} ${H}`} aria-hidden>
          {/* La carretera entera (gris) y lo que ya has recorrido (azul) */}
          <path d={road(0, steps.length - 1)} fill="none" stroke="rgba(255,255,255,.10)" strokeWidth={44} strokeLinecap="round" strokeLinejoin="round" />
          <path d={road(0, steps.length - 1)} fill="none" stroke="#151a2e" strokeWidth={34} strokeLinecap="round" strokeLinejoin="round" />
          {reach > 0 && (
            <>
              <path d={road(0, reach)} fill="none" stroke="#0a84ff" strokeWidth={34} strokeLinecap="round" strokeLinejoin="round" opacity={0.9} />
              <path d={road(0, reach)} fill="none" stroke="rgba(255,255,255,.18)" strokeWidth={14} strokeLinecap="round" strokeLinejoin="round" />
            </>
          )}
          <path d={road(0, steps.length - 1)} fill="none" stroke="rgba(255,255,255,.55)" strokeWidth={3} strokeDasharray="14 18" strokeLinecap="round" />
        </svg>
        {steps.map((s, i) => {
          const [x, y] = pts[i];
          const open = s.state === "open";
          const isNext = s.state === "next";
          const circle = (
            <span
              className={`ps-sel relative grid place-items-center rounded-full ring-1 ${
                open
                  ? "h-[64px] w-[64px] text-[30px] ring-white/30 sm:h-[84px] sm:w-[84px] sm:text-[38px]"
                  : isNext
                    ? "h-[70px] w-[70px] text-[32px] ring-[3px] ring-white sm:h-[92px] sm:w-[92px] sm:text-[40px]"
                    : "h-[54px] w-[54px] bg-[#1a1f33] text-[22px] ring-white/15 sm:h-[70px] sm:w-[70px] sm:text-[28px]"
              } shadow-[0_14px_30px_-10px_rgba(0,0,0,.8)]`}
              style={open || isNext ? { background: `radial-gradient(circle at 30% 25%, ${s.color}, #0b1020 125%)` } : undefined}
            >
              {isNext && <span className="absolute inset-0 animate-ping rounded-full ring-2 ring-white/40" />}
              <span className={open ? "drop-shadow-[0_4px_10px_rgba(0,0,0,.45)]" : isNext ? "opacity-90" : "opacity-70 grayscale"}>{open || isNext ? s.emoji : "🔒"}</span>
              <span className="absolute -left-1 -top-1 grid h-6 w-6 place-items-center rounded-full vm-white text-[12px] font-bold shadow">{i + 1}</span>
            </span>
          );
          return (
            <div
              key={s.id}
              className="absolute flex w-[110px] -translate-x-1/2 -translate-y-[38px] flex-col items-center text-center sm:w-[150px] sm:-translate-y-[46px]"
              style={{ left: `${(x / W) * 100}%`, top: `${(y / H) * 100}%` }}
            >
              {open ? (
                <Link href={s.href} title={s.what} className="ps-group flex flex-col items-center outline-none">
                  {circle}
                </Link>
              ) : (
                <span title={s.what}>{circle}</span>
              )}
              <span className={`mt-2 rounded-full px-2 py-0.5 text-[12px] font-semibold leading-tight sm:text-[14px] ${open || isNext ? "bg-[#0b1020]/80 text-white" : "text-white/45"}`}>{s.name}</span>
              <span className={`mt-0.5 text-[11px] leading-tight sm:text-[12px] ${isNext ? "text-[#5eb0ff]" : "text-white/45"}`}>
                {open ? (i === 0 ? "Empieza aquí" : "✓ Abierto") : isNext ? (s.courses ? "Acaba un curso" : `Faltan ${s.left}`) : s.need}
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}
