"use client";

import Coin from "@/components/rewards/coins/Coin";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { fireworks, haptic, sounds } from "@/lib/core/fx";

export type Drop = {
  kind: "copia" | "monedas" | "oro" | "leyenda" | "especial";
  coins?: number;
  card?: { name: string; image: string | null; text: string | null; locked: boolean; course?: string | null };
};

const COLOR = { leyenda: "#bf5af2", oro: "#ffd60a", especial: "#64d2ff", copia: "#ffffff", monedas: "#ffd60a" } as const;
const LABEL = { leyenda: "👑 Icono", oro: "✨ Oro", especial: "Personaje especial", copia: "Copia", monedas: "Monedas" } as const;

/**
 * Abrir un sobre a pantalla completa: la carta entra boca abajo, tiembla cogiendo el color de lo que trae,
 * se da la vuelta con un destello y aparece el nombre. La página de debajo no se mueve.
 * Tocar la pantalla mientras tiembla la da la vuelta antes.
 */
export default function VmPackReveal({ drop, onClose }: { drop: Drop; onClose: () => void }) {
  const [phase, setPhase] = useState<"charge" | "flip" | "done">("charge");
  const btn = useRef<HTMLButtonElement>(null);
  const flippedOnce = useRef(false);
  const color = COLOR[drop.kind];
  const big = drop.kind === "leyenda" || drop.kind === "oro";

  // La página de debajo se queda quieta (sin scroll) mientras está abierto
  useEffect(() => {
    const y = window.scrollY;
    const html = document.documentElement;
    const prev = { o: html.style.overflow, b: document.body.style.overflow, s: html.style.scrollBehavior };
    html.style.overflow = "hidden";
    document.body.style.overflow = "hidden";
    return () => {
      html.style.overflow = prev.o;
      document.body.style.overflow = prev.b;
      html.style.scrollBehavior = "auto";
      window.scrollTo(0, y);
      html.style.scrollBehavior = prev.s;
    };
  }, []);

  useEffect(() => {
    sounds.riser(1.8);
    const t = setTimeout(() => flip(), 2000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function flip() {
    if (flippedOnce.current) return;
    flippedOnce.current = true;
    setPhase("flip");
    if (drop.kind === "leyenda") {
      sounds.legendary();
      setTimeout(() => fireworks(5), 500);
    } else if (drop.kind === "oro") sounds.shimmer();
    else sounds.impact();
    haptic([20, 40, 30]);
    setTimeout(() => setPhase("done"), 900);
  }

  useEffect(() => {
    if (phase === "done") btn.current?.focus({ preventScroll: true });
  }, [phase]);

  const flipped = phase !== "charge";
  // Va directo al <body>: así nada de la página (animaciones, transformaciones) lo mueve
  return createPortal(
    <div
      className="fixed inset-0 z-[200] flex h-[100dvh] touch-none flex-col items-center justify-center overflow-hidden overscroll-none bg-black px-6 text-white"
      role="dialog"
      aria-modal
      onClick={() => phase === "charge" && flip()}
    >
      {/* Luz de fondo: crece mientras tiembla y gira cuando se da la vuelta */}
      <div
        className="pointer-events-none absolute left-1/2 top-1/2 h-[140vmax] w-[140vmax] -translate-x-1/2 -translate-y-1/2 transition-opacity duration-700"
        style={{ opacity: flipped ? (big ? 0.55 : 0.25) : 0.12 }}
      >
        <div className="vm-rays h-full w-full" style={{ background: `repeating-conic-gradient(from 0deg, ${color}55 0deg 6deg, transparent 6deg 18deg)`, maskImage: "radial-gradient(circle, black 0%, transparent 45%)", WebkitMaskImage: "radial-gradient(circle, black 0%, transparent 45%)" }} />
      </div>
      <div
        className="pointer-events-none absolute left-1/2 top-1/2 h-[80vmin] w-[80vmin] -translate-x-1/2 -translate-y-1/2 rounded-full blur-3xl transition-all duration-[1800ms]"
        style={{ background: `radial-gradient(circle, ${color} 0%, transparent 65%)`, opacity: flipped ? 0.35 : 0.5, transform: `translate(-50%,-50%) scale(${flipped ? 1.1 : 0.7})` }}
      />
      {flipped && (
        <>
          <div className="vm-flash pointer-events-none absolute inset-0 bg-white" />
          <div className="vm-ring pointer-events-none absolute left-1/2 top-1/2 -ml-[110px] -mt-[110px] h-[220px] w-[220px] rounded-full border-2" style={{ borderColor: color }} />
        </>
      )}

      <p className={`relative h-5 text-[13px] font-medium uppercase tracking-[.22em] text-white/60 transition-opacity duration-500 ${phase === "done" ? "opacity-100" : "opacity-0"}`}>{LABEL[drop.kind]}</p>

      {/* La carta */}
      <div className="vm-stage vm-enter relative mt-5">
        <div className={phase === "charge" ? "vm-charge" : ""}>
          <div className={`vm-card3d aspect-[3/4] h-[min(52dvh,380px,calc(80vw*4/3))] ${flipped ? "is-flipped" : ""}`}>
            {/* Dorso */}
            <div className="vm-face grid place-items-center bg-[linear-gradient(150deg,#1a2347,#0a0f1f_60%,#22104a)] ring-1 ring-white/15" style={{ boxShadow: `0 0 60px -10px ${color}` }}>
              <div className="absolute inset-3 rounded-[20px] border border-white/10" />
              <div className="grid h-24 w-24 place-items-center rounded-full border border-white/25 text-[44px]">🌍</div>
              <span className="absolute bottom-6 text-[11px] font-medium uppercase tracking-[.3em] text-white/40">La vuelta al mundo</span>
            </div>
            {/* Cara */}
            <div className="vm-face vm-face-front bg-[#0d1224]" style={{ boxShadow: `0 0 ${big ? 70 : 40}px -8px ${color}`, outline: `${big ? 3 : 1}px solid ${big ? color : "rgba(255,255,255,.15)"}` }}>
              {drop.card?.image ? (
                <>
                  <Image src={drop.card.image} alt="" fill sizes="300px" unoptimized className={`object-cover ${drop.card.locked ? "grayscale" : ""}`} />
                  {drop.card.locked && <span className="absolute inset-0 grid place-items-center bg-black/45 text-[56px]">🔒</span>}
                </>
              ) : (
                <div className="grid h-full place-items-center bg-[radial-gradient(circle,#5a4500,#0d1224_70%)]"><Coin size={96} /></div>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className={`relative mt-6 min-h-[150px] max-w-[440px] text-center ${phase === "done" ? "vm-up" : "invisible"}`}>
        <h2 className="text-[30px] font-semibold leading-tight tracking-[-0.03em]">{drop.kind === "monedas" ? `+${drop.coins} monedas` : drop.card?.name}</h2>
        {drop.card?.locked ? (
          <p className="mt-2 text-[16px] text-white/70">Acaba el curso «{drop.card.course}» para despertarlo.</p>
        ) : (
          drop.card?.text && <p className="mt-2 text-[16px] text-white/70">{drop.card.text[0].toUpperCase() + drop.card.text.slice(1)}.</p>
        )}
        <button ref={btn} type="button" onClick={onClose} className="vm-white mt-6 rounded-full px-10 py-3.5 text-[17px] font-semibold">
          Seguir
        </button>
      </div>
      {phase === "charge" && <p className="absolute bottom-8 text-[13px] text-white/35">Toca para darle la vuelta</p>}
    </div>,
    document.body,
  );
}
