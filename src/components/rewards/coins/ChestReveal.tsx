"use client";

import Coin from "@/components/rewards/coins/Coin";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

export type ChestPrize = {
  kind: string;
  coins: number;
  card?: { name: string; image: string | null; tier: string; repeat: boolean; ability: string; text: string } | null;
};

const TIER: Record<string, { name: string; color: string }> = {
  comun: { name: "Normal", color: "#ffffff" },
  plata: { name: "Plata", color: "#c9d4e2" },
  oro: { name: "Oro", color: "#ffd60a" },
};

/**
 * Abrir el cofre gratis a pantalla completa: el cofre entra, tiembla cada vez más con la luz creciendo,
 * revienta con un destello y aparece el premio en grande. Mientras tiembla, `prize` es null (aún llega del servidor).
 */
export default function ChestReveal({ prize, next, onClose }: { prize: ChestPrize | null; next: string; onClose: () => void }) {
  const [count, setCount] = useState(0);
  const btn = useRef<HTMLButtonElement>(null);
  const burst = !!prize; // cuando llega el premio, el cofre revienta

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
    const t0 = performance.now();
    let raf = 0;
    const step = (t: number) => {
      const p = Math.min(1, (t - t0 - 350) / 1100);
      setCount(Math.max(0, Math.round(prize.coins * (1 - (1 - Math.max(p, 0)) ** 3))));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    const f = setTimeout(() => btn.current?.focus({ preventScroll: true }), 900);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(f);
    };
  }, [prize]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === "Escape" && burst && onClose();
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [burst, onClose]);

  const card = prize?.kind === "personaje" ? prize.card : null;
  const color = card ? (TIER[card.tier]?.color ?? "#ffd60a") : "#ffb020";

  return createPortal(
    <div className="fixed inset-0 z-[200] flex h-[100dvh] touch-none flex-col items-center justify-center overflow-hidden bg-[#0b0702] px-6 text-white" role="dialog" aria-modal aria-label="Cofre gratis">
      {/* Rayos de luz que giran: crecen al reventar */}
      <div className="pointer-events-none absolute left-1/2 top-1/2 h-[150vmax] w-[150vmax] -translate-x-1/2 -translate-y-1/2 transition-opacity duration-700" style={{ opacity: burst ? 0.6 : 0.18 }}>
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
        // El cofre, temblando cada vez más
        <div className="relative flex flex-col items-center">
          <div className="vm-enter">
            <span className="chest-big-shake block text-[min(42vw,200px)] leading-none" style={{ filter: `drop-shadow(0 0 40px ${color})` }}>
              🎁
            </span>
          </div>
          <p className="mt-8 text-[15px] font-medium uppercase tracking-[.25em] text-white/60">Abriendo tu cofre…</p>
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
                <p className="vm-up mt-6 text-[14px] font-semibold uppercase tracking-[.25em] text-[#ffd60a]">Monedas</p>
                <p className="vm-up text-[64px] font-black leading-none tabular-nums tracking-[-0.03em]">+{count}</p>
              </>
            ) : prize.kind === "sobre" ? (
              <>
                <span className="chest-prize-pop block text-[150px] leading-none" style={{ filter: "drop-shadow(0 0 40px #7b2ff7)" }}>
                  🎁
                </span>
                <p className="vm-up mt-6 text-[14px] font-semibold uppercase tracking-[.25em] text-[#c9a7ff]">¡Un sobre!</p>
                <p className="vm-up mt-1 text-[30px] font-bold leading-tight">Trae un personaje del juego</p>
              </>
            ) : card ? (
              <>
                <span
                  className="chest-prize-pop relative block aspect-[3/4] h-[min(46dvh,340px)] overflow-hidden rounded-[24px]"
                  style={{ boxShadow: `0 0 70px -6px ${color}`, outline: `3px solid ${color}` }}
                >
                  {card.image && <Image src={card.image} alt={card.name} fill sizes="260px" unoptimized className="object-cover" />}
                </span>
                <p className="vm-up mt-6 text-[14px] font-semibold uppercase tracking-[.25em]" style={{ color }}>
                  {TIER[card.tier]?.name ?? ""} · {card.repeat ? "ya lo tenías" : "¡personaje nuevo!"}
                </p>
                <p className="vm-up mt-1 text-[34px] font-bold leading-tight tracking-[-0.02em]">{card.name}</p>
                <p className="vm-up mt-2 text-[17px] text-white/75">
                  {card.repeat ? (
                    <span className="inline-flex items-center gap-1.5">
                      Te llevas +{prize.coins} <Coin size={16} />
                    </span>
                  ) : (
                    <>
                      <b className="text-white">{card.ability}:</b> {card.text}.
                    </>
                  )}
                </p>
              </>
            ) : null}

            <div className="vm-up mt-8 flex flex-wrap items-center justify-center gap-3">
              {prize.kind === "sobre" && (
                <Link href="/juego/personajes" className="vm-white rounded-full px-8 py-3.5 text-[17px] font-semibold">
                  Abrir el sobre
                </Link>
              )}
              <button
                ref={btn}
                type="button"
                onClick={onClose}
                className={`rounded-full px-10 py-3.5 text-[17px] font-semibold ${prize.kind === "sobre" ? "bg-white/10 ring-1 ring-white/20" : "vm-white"}`}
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
