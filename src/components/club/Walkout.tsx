"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { fireworks, haptic, sounds } from "@/lib/core/fx";

export type Clue = { small: string; big: string };

/**
 * «La salida»: cuando toca algo bueno, la pantalla se apaga, sale un haz de luz del color de la rareza
 * y aparecen pistas una a una (familia, curso…) hasta que se revela la carta. Tocar = saltar al final.
 */
export default function Walkout({
  color,
  clues,
  children,
  onDone,
  doneLabel = "Continuar",
}: {
  color: string;
  clues: Clue[];
  children: React.ReactNode;
  onDone: () => void;
  doneLabel?: string;
}) {
  // -1: haz de luz · 0..n-1: pistas · n: revelado
  const [step, setStep] = useState(-1);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const n = clues.length;

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    sounds.heartbeat();
    sounds.riser(1.2);
    haptic([10, 60, 10]);
    const list = timers.current;
    const at = (ms: number, fn: () => void) => list.push(setTimeout(fn, ms));
    clues.forEach((_, i) =>
      at(1300 + i * 1150, () => {
        setStep(i);
        sounds.impact();
        haptic(20);
      }),
    );
    at(1300 + n * 1150 + 200, () => reveal());
    return () => {
      document.body.style.overflow = prev;
      list.forEach(clearTimeout);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function reveal() {
    timers.current.forEach(clearTimeout);
    setStep((s) => {
      if (s === n) return s;
      sounds.legendary();
      fireworks(6);
      haptic([40, 40, 90]);
      return n;
    });
  }

  const revealed = step === n;
  // Se pinta directamente en <body>, para tapar toda la pantalla (también dentro del fondo del juego)
  const client = useSyncExternalStore(noop, () => true, () => false);
  if (!client) return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Revelación"
      onClick={() => !revealed && reveal()}
      className="cr-fade fixed inset-0 z-[80] grid place-items-center overflow-hidden bg-[#030308] text-white"
    >
      {/* Rayos que giran y haz de luz */}
      <div
        className="wo-rays pointer-events-none absolute left-1/2 top-1/2 h-[180vmax] w-[180vmax] opacity-40"
        style={{ background: `repeating-conic-gradient(from 0deg, ${color}55 0deg 6deg, transparent 6deg 18deg)`, maskImage: "radial-gradient(circle, #000 0%, transparent 55%)", WebkitMaskImage: "radial-gradient(circle, #000 0%, transparent 55%)" }}
      />
      <div
        className="wo-beam pointer-events-none absolute bottom-0 left-1/2 h-full w-[34vmin]"
        style={{ background: `linear-gradient(0deg, ${color} 0%, ${color}66 40%, transparent 100%)`, filter: "blur(18px)" }}
      />
      <div className="pointer-events-none absolute bottom-[-20vmin] left-1/2 h-[50vmin] w-[90vmin] -translate-x-1/2 rounded-full blur-[60px]" style={{ background: color, opacity: 0.55 }} />

      <div className="relative flex min-h-[60vh] flex-col items-center justify-center px-6 text-center">
        {!revealed && step >= 0 && (
          <div key={step} className="wo-clue">
            <p className="text-[14px] font-semibold uppercase tracking-[.3em] text-white/60">{clues[step].small}</p>
            <p className="mt-2 text-[44px] font-black uppercase leading-none tracking-[-0.02em] sm:text-[68px]" style={{ textShadow: `0 0 40px ${color}` }}>
              {clues[step].big}
            </p>
          </div>
        )}
        {revealed && (
          <div className="flex flex-col items-center gap-6">
            <div className="wo-flash pointer-events-none fixed inset-0 bg-white" />
            <div className="wo-card">{children}</div>
            <button
              onClick={(e) => {
                e.stopPropagation();
                onDone();
              }}
              className="cr-appear rounded-full px-7 py-3 text-[16px] font-semibold shadow-[0_10px_40px_rgba(255,255,255,.3)] transition hover:scale-[1.03]"
              style={{ animationDelay: ".6s", background: "#fff", color: "#070a17" }}
            >
              {doneLabel}
            </button>
          </div>
        )}
        {!revealed && <p className="absolute bottom-[-18vh] text-[13px] text-white/35">Toca para ver ya</p>}
      </div>
    </div>,
    document.body,
  );
}

const noop = () => () => {};
