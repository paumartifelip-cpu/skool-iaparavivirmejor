"use client";

import Bola, { type BolaName } from "@/components/ui/Bola";
import Coin from "@/components/rewards/coins/Coin";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

export type ChestPrize = {
  kind: string;
  coins: number;
};

/** Los premios que no son monedas ni sobre: su emoji, su color y lo que dicen. */
const OTHER: Record<string, { emoji: string; bola: BolaName; color: string; label: string; title: string }> = {
  ataque: { emoji: "⚔️", bola: "o-ataque", color: "#30d158", label: "Ataque extra", title: "Un ataque más en el mapa, solo para hoy" },
  protector: { emoji: "🛡️", bola: "o-escudo", color: "#3b8bff", label: "Protector de racha", title: "Salva tu racha un día que fallas" },
};

/**
 * Abrir el cofre gratis a pantalla completa: el cofre entra, tiembla cada vez más con la luz creciendo,
 * revienta con un destello y aparece el premio en grande. Mientras tiembla, `prize` es null (aún llega del servidor).
 */
/** El cofre: el mismo icono nuevo que en el resto del juego (o-cofre). Al abrirse crece, brilla y sale el haz de luz. */
export function Chest({ open, color }: { open: boolean; color: string }) {
  return (
    <div className="relative grid h-[230px] w-[270px] place-items-center">
      {open && <div className="chest-beam pointer-events-none absolute bottom-[120px] left-1/2 h-[70vh] w-[210px]" style={{ background: `linear-gradient(to top, ${color}, transparent)` }} />}
      <div
        className="pointer-events-none absolute left-1/2 top-1/2 h-[200px] w-[200px] -translate-x-1/2 -translate-y-1/2 rounded-full transition-opacity duration-300"
        style={{ background: `radial-gradient(circle, #fff6c8 0%, ${color} 45%, transparent 70%)`, opacity: open ? 0.9 : 0 }}
      />
      <div
        className="relative transition-transform duration-500"
        style={{ transform: open ? "scale(1.12)" : "scale(1)", transitionTimingFunction: "cubic-bezier(.3,1.7,.5,1)" }}
      >
        <Bola name="o-cofre" size={230} />
      </div>
    </div>
  );
}

export default function ChestReveal({ prize, next, onClose }: { prize: ChestPrize | null; next: string; onClose: () => void }) {
  const [count, setCount] = useState(0);
  const btn = useRef<HTMLButtonElement>(null);
  const opening = !!prize; // cuando llega el premio, la tapa se abre…
  const [burst, setBurst] = useState(false); // …y un momento después sale el premio

  // La página de debajo se queda quieta mientras está abierto
  useEffect(() => {
    const html = document.documentElement;
    const prev = [html.style.overflow, document.body.style.overflow];
    html.style.overflow = "hidden";
    document.body.style.overflow = "hidden";
    return () => {
      html.style.overflow = prev[0];
      document.body.style.overflow = prev[1];
    };
  }, []);

  // Cuando llega el premio: destello y, si son monedas, el contador sube de 0 a lo ganado
  useEffect(() => {
    if (!prize) return;
    const show = setTimeout(() => setBurst(true), 1100);
    const t0 = performance.now() + 1100;
    let raf = 0;
    const step = (t: number) => {
      const p = Math.min(1, (t - t0 - 350) / 1100);
      setCount(Math.max(0, Math.round(prize.coins * (1 - (1 - Math.max(p, 0)) ** 3))));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    const f = setTimeout(() => btn.current?.focus({ preventScroll: true }), 2000);
    return () => {
      clearTimeout(show);
      cancelAnimationFrame(raf);
      clearTimeout(f);
    };
  }, [prize]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === "Escape" && burst && onClose();
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [burst, onClose]);

  const other = prize ? OTHER[prize.kind] : undefined;
  const color = other?.color ?? "#ffb020";

  return createPortal(
    <div className="fixed inset-0 z-[200] flex h-[100dvh] touch-none flex-col items-center justify-center overflow-hidden bg-[#0b0702] px-6 text-white" role="dialog" aria-modal aria-label="Cofre gratis">
      {/* Rayos de luz que giran: crecen al reventar */}
      <div className="pointer-events-none absolute left-1/2 top-1/2 h-[150vmax] w-[150vmax] -translate-x-1/2 -translate-y-1/2 transition-opacity duration-700" style={{ opacity: burst ? 0.6 : opening ? 0.4 : 0.18 }}>
        <div
          className="vm-rays h-full w-full"
          style={{
            background: `repeating-conic-gradient(from 0deg, ${color}66 0deg 5deg, transparent 5deg 15deg)`,
            maskImage: "radial-gradient(circle, black 0%, transparent 45%)",
            WebkitMaskImage: "radial-gradient(circle, black 0%, transparent 45%)",
          }}
        />
      </div>
      {/* Resplandor cálido */}
      <div
        className="pointer-events-none absolute left-1/2 top-1/2 h-[90vmin] w-[90vmin] rounded-full blur-3xl transition-all duration-[1600ms]"
        style={{ background: `radial-gradient(circle, ${color} 0%, transparent 65%)`, opacity: burst ? 0.4 : 0.55, transform: `translate(-50%,-50%) scale(${burst ? 1.2 : 0.6})` }}
      />
      {/* Chispas que suben */}
      <div className="pointer-events-none absolute inset-0">
        {Array.from({ length: 18 }, (_, i) => (
          <span
            key={i}
            className="chest-spark absolute bottom-[-10px] h-1.5 w-1.5 rounded-full"
            style={{ left: `${(i * 37) % 100}%`, background: color, animationDelay: `${(i * 0.23) % 2.4}s`, animationDuration: `${2.2 + (i % 5) * 0.4}s` }}
          />
        ))}
      </div>

      {burst && (
        <>
          <div className="vm-flash pointer-events-none absolute inset-0 bg-white" />
          <div className="vm-ring pointer-events-none absolute left-1/2 top-1/2 -ml-[120px] -mt-[120px] h-[240px] w-[240px] rounded-full border-4" style={{ borderColor: color }} />
        </>
      )}

      {!burst ? (
        // El cofre: tiembla cada vez más y, cuando llega el premio, se para y se abre la tapa
        <div className="relative flex flex-col items-center">
          <div className="vm-enter">
            <div className={opening ? "chest-settle" : "chest-big-shake"} style={{ filter: `drop-shadow(0 0 ${opening ? 50 : 30}px ${color}88)` }}>
              <Chest open={opening} color={color} />
            </div>
          </div>
          <p className="mt-10 text-[15px] font-medium uppercase tracking-[.25em] max-sm:normal-case max-sm:tracking-normal text-white/60">{opening ? "¡Se abre!" : "Abriendo tu cofre…"}</p>
        </div>
      ) : (
        prize && (
          <div className="relative flex max-w-[460px] flex-col items-center text-center">
            {/* El premio */}
            {prize.kind === "monedas" ? (
              <>
                <div className="chest-prize-pop">
                  <Coin size={150} />
                </div>
                <p className="vm-up mt-6 text-[14px] font-semibold uppercase tracking-[.25em] max-sm:normal-case max-sm:tracking-normal text-[#ffd60a]">Monedas</p>
                <p className="vm-up text-[64px] font-black leading-none tabular-nums tracking-[-0.03em]">+{count}</p>
              </>
            ) : prize.kind === "sobre" ? (
              <>
                <span className="chest-prize-pop block leading-none" style={{ filter: "drop-shadow(0 0 40px #7b2ff7)" }}>
                  <Bola name="o-sobre" size={170} />
                </span>
                <p className="vm-up mt-6 text-[14px] font-semibold uppercase tracking-[.25em] max-sm:normal-case max-sm:tracking-normal text-[#c9a7ff]">¡Un sobre!</p>
                <p className="vm-up mt-1 text-[30px] font-bold leading-tight">Trae un personaje del juego</p>
              </>
            ) : other ? (
              <>
                <span className="chest-prize-pop block leading-none" style={{ filter: `drop-shadow(0 0 40px ${other.color})` }}>
                  <Bola name={other.bola} size={180} />
                </span>
                <p className="vm-up mt-6 text-[14px] font-semibold uppercase tracking-[.25em] max-sm:normal-case max-sm:tracking-normal" style={{ color: other.color }}>
                  {other.label}
                </p>
                <p className="vm-up mt-1 text-[30px] font-bold leading-tight">{other.title}</p>
                {prize.coins > 0 && (
                  <p className="vm-up mt-2 inline-flex items-center gap-1.5 text-[17px] text-white/75">
                    Ya tenías los que caben: te llevas +{prize.coins} <Coin size={16} />
                  </p>
                )}
              </>
            ) : null}

            <div className="vm-up mt-8 flex max-sm:w-[calc(100vw-48px)] flex-wrap items-center justify-center gap-3">
              {prize.kind === "sobre" && (
                <Link href="/juego/tienda" className="vm-white rounded-full px-8 py-3.5 text-[17px] font-semibold max-sm:min-h-12 max-sm:w-full max-sm:text-center max-sm:!text-[17px]">
                  Abrir el sobre
                </Link>
              )}
              <button
                ref={btn}
                type="button"
                onClick={onClose}
                className={`rounded-full px-10 py-3.5 text-[17px] font-semibold max-sm:min-h-12 max-sm:w-full max-sm:!text-[17px] ${prize.kind === "sobre" ? "bg-white/10 ring-1 ring-white/20" : "vm-white"}`}
              >
                ¡Genial!
              </button>
            </div>
            <p className="vm-up mt-4 text-[14px] text-white/45">El siguiente cofre estará listo en {next}.</p>
          </div>
        )
      )}
    </div>,
    document.body,
  );
}
