"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";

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

// El camino sube y baja como en un juego de niveles
const GAP = 132;
const WAVE = [0, 46, 74, 46, 0, -46, -74, -46];
const MID = 100;

/**
 * Tu camino: todo el juego en un solo camino. Cada parada se abre aprendiendo (lecciones y cursos).
 * Lo abierto tiene color y se puede tocar; la siguiente parada brilla y dice lo que falta; lo demás, con candado.
 */
export type RankInfo = { label: string; emoji: string; color: string; next: string; mult: number; xp: number; from: number; to: number; left: number; win: number };

export default function PathMap({ steps, lessons, rank }: { steps: PathNode[]; lessons: number; rank: RankInfo }) {
  const box = useRef<HTMLDivElement>(null);
  const next = steps.find((s) => s.state === "next");
  const done = steps.filter((s) => s.state === "open").length;

  // Que la siguiente parada quede a la vista
  useEffect(() => {
    const el = box.current?.querySelector<HTMLElement>("[data-next='true']");
    if (box.current && el) box.current.scrollLeft = el.offsetLeft - box.current.clientWidth / 2 + 60;
  }, []);

  const pts = steps.map((_, i) => [GAP / 2 + i * GAP, MID + WAVE[i % WAVE.length]] as const);
  const width = steps.length * GAP;
  const lastOpen = steps.reduce((n, s, i) => (s.state === "open" ? i : n), 0);
  const line = (a: number, b: number) => pts.slice(a, b + 1).map(([x, y]) => `${x},${y}`).join(" ");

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

      <div
        ref={box}
        className="-mx-4 mt-5 overflow-x-auto px-4 pb-2 [mask-image:linear-gradient(90deg,transparent,#000_3%,#000_97%,transparent)] [scrollbar-width:thin]"
      >
        <div className="relative" style={{ width, height: 260 }}>
          <svg className="absolute inset-0" width={width} height={260} aria-hidden>
            <polyline points={line(0, steps.length - 1)} fill="none" stroke="rgba(255,255,255,.14)" strokeWidth={6} strokeDasharray="2 14" strokeLinecap="round" />
            <polyline points={line(0, Math.min(lastOpen + 1, steps.length - 1))} fill="none" stroke="#0a84ff" strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" opacity={0.85} />
          </svg>
          {steps.map((s, i) => {
            const [x, y] = pts[i];
            const open = s.state === "open";
            const isNext = s.state === "next";
            const circle = (
              <span
                className={`ps-sel relative grid place-items-center rounded-full text-[34px] ring-1 ${
                  open ? "h-[76px] w-[76px] ring-white/25" : isNext ? "h-[84px] w-[84px] ring-[3px] ring-white" : "h-[66px] w-[66px] bg-[#1a1d2b] text-[26px] ring-white/10"
                }`}
                style={open || isNext ? { background: `radial-gradient(circle at 30% 25%, ${s.color}, #0b1020 120%)` } : undefined}
              >
                {isNext && <span className="absolute inset-0 animate-ping rounded-full ring-2 ring-white/40" />}
                <span className={open ? "drop-shadow-[0_4px_10px_rgba(0,0,0,.45)]" : isNext ? "opacity-90 grayscale-[.3]" : "opacity-60 grayscale"}>
                  {open || isNext ? s.emoji : "🔒"}
                </span>
              </span>
            );
            return (
              <div
                key={s.id}
                data-next={isNext}
                className="absolute flex w-[124px] -translate-x-1/2 -translate-y-[42px] flex-col items-center text-center"
                style={{ left: x, top: y }}
              >
                {open ? (
                  <Link href={s.href} title={s.what} className="ps-group flex flex-col items-center outline-none">
                    {circle}
                  </Link>
                ) : (
                  <span title={s.what}>{circle}</span>
                )}
                <span className={`mt-2 text-[13px] font-semibold leading-tight ${open ? "text-white" : isNext ? "text-white" : "text-white/45"}`}>{s.name}</span>
                <span className={`mt-0.5 text-[12px] leading-tight ${isNext ? "text-[#5eb0ff]" : "text-white/40"}`}>
                  {open ? (i === 0 ? "Empieza aquí" : "✓ Abierto") : isNext ? (s.courses ? "Acaba un curso" : `Faltan ${s.left}`) : s.need}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
