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
/** El cofre dibujado: cuerpo de madera con herrajes dorados y la tapa aparte, que se abre hacia atrás. */
export function Chest({ open, color }: { open: boolean; color: string }) {
  return (
    <div className="relative h-[230px] w-[270px]">
      {open && <div className="chest-beam pointer-events-none absolute bottom-[110px] left-1/2 h-[70vh] w-[210px]" style={{ background: `linear-gradient(to top, ${color}, transparent)` }} />}
      {/* Tapa abierta (se ve su cara de dentro, inclinada hacia atrás): crece desde la bisagra */}
      <svg
        viewBox="0 0 300 110"
        className="absolute left-[-15px] top-[-10px] h-[110px] w-[300px] transition-transform duration-500"
        style={{ transformOrigin: "50% 100%", transform: open ? "scaleY(1)" : "scaleY(0)", transitionDelay: open ? "180ms" : "0ms", transitionTimingFunction: "cubic-bezier(.3,1.7,.5,1)" }}
        aria-hidden
      >
        <path d="M23 104 L4 18 C40 4 260 4 296 18 L277 104 Z" fill="#4a2409" stroke="#3a1a06" strokeWidth="4" />
        <path d="M30 96 L14 24 C50 12 250 12 286 24 L270 96 Z" fill="#6b3512" />
        <path d="M4 18 C40 4 260 4 296 18 L292 30 C256 18 44 18 8 30 Z" fill="url(#cg)" stroke="#6b4508" strokeWidth="2" />
        <path d="M23 104 L277 104 L274 92 L26 92 Z" fill="url(#cg)" stroke="#6b4508" strokeWidth="2" />
      </svg>
      {/* Cuerpo */}
      <svg viewBox="0 0 270 140" className="absolute bottom-0 left-0 h-[140px] w-[270px]" aria-hidden>
        <defs>
          <linearGradient id="cw" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#a35a24" />
            <stop offset="1" stopColor="#5e2f10" />
          </linearGradient>
          <linearGradient id="cg" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#ffe27a" />
            <stop offset=".5" stopColor="#f0b323" />
            <stop offset="1" stopColor="#a8700c" />
          </linearGradient>
        </defs>
        <rect x="8" y="6" width="254" height="128" rx="12" fill="url(#cw)" stroke="#3a1a06" strokeWidth="4" />
        <path d="M14 50h242M14 92h242" stroke="#4a2409" strokeWidth="3" opacity=".6" />
        <rect x="8" y="4" width="254" height="14" rx="5" fill="url(#cg)" stroke="#6b4508" strokeWidth="2" />
        <rect x="34" y="6" width="22" height="128" fill="url(#cg)" stroke="#6b4508" strokeWidth="2" />
        <rect x="214" y="6" width="22" height="128" fill="url(#cg)" stroke="#6b4508" strokeWidth="2" />
        <rect x="8" y="120" width="254" height="14" rx="5" fill="url(#cg)" stroke="#6b4508" strokeWidth="2" />
        {/* Cerradura */}
        <rect x="113" y="14" width="44" height="50" rx="8" fill="url(#cg)" stroke="#6b4508" strokeWidth="2.5" />
        <circle cx="135" cy="34" r="6" fill="#3a1a06" />
        <path d="M132 36h6l2 16h-10z" fill="#3a1a06" />
      </svg>
      {/* Dentro: un montón de oro que brilla */}
      <div
        className="pointer-events-none absolute left-1/2 top-[74px] h-[34px] w-[236px] -translate-x-1/2 rounded-[50%] transition-opacity duration-300"
        style={{ background: "radial-gradient(ellipse at 50% 40%, #fffbe0 0%, #ffd84a 35%, #e0a010 70%, #8a5a00 100%)", boxShadow: `0 0 50px 18px ${color}`, opacity: open ? 1 : 0, transitionDelay: open ? "150ms" : "0ms" }}
      />
      {/* Tapa cerrada: se levanta (se encoge hacia la bisagra) al abrirse */}
      <div
        className="absolute left-0 top-[4px] h-[100px] w-[270px] transition-transform duration-200 ease-in"
        style={{ transformOrigin: "50% 100%", transform: open ? "scaleY(0)" : "scaleY(1)" }}
      >
        <svg viewBox="0 0 270 100" className="h-full w-full" aria-hidden>
          <path d="M8 96 V52 C8 14 60 4 135 4 C210 4 262 14 262 52 V96 Z" fill="url(#cw)" stroke="#3a1a06" strokeWidth="4" />
          <path d="M14 60 C40 40 230 40 256 60" stroke="#4a2409" strokeWidth="3" fill="none" opacity=".6" />
          <path d="M34 96 V30 C40 18 50 14 56 13 V96 Z" fill="url(#cg)" stroke="#6b4508" strokeWidth="2" />
          <path d="M236 96 V30 C230 18 220 14 214 13 V96 Z" fill="url(#cg)" stroke="#6b4508" strokeWidth="2" />
          <rect x="8" y="84" width="254" height="14" rx="5" fill="url(#cg)" stroke="#6b4508" strokeWidth="2" />
          <path d="M120 84 h30 v14 a15 15 0 0 1 -30 0 z" fill="url(#cg)" stroke="#6b4508" strokeWidth="2" />
        </svg>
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

  const card = prize?.kind === "personaje" ? prize.card : null;
  const color = card ? (TIER[card.tier]?.color ?? "#ffd60a") : "#ffb020";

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
          <p className="mt-10 text-[15px] font-medium uppercase tracking-[.25em] text-white/60">{opening ? "¡Se abre!" : "Abriendo tu cofre…"}</p>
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
