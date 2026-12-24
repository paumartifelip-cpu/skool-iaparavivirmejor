"use client";

import { useEffect, useImperativeHandle, useRef } from "react";
import { haptic, sounds } from "@/lib/core/fx";

/** Colores que se distinguen también con daltonismo: se alternan claros y oscuros y van separados por una línea blanca. */
const COLORS = ["#2853b0", "#f7d150", "#cf5a2a", "#5db8ea"] as const;
/** La casilla con premio escrito va en blanco: destaca sin depender del color. */
export const sliceColor = (labels: string[], i: number) => (labels[i] ? "#ffffff" : COLORS[i % COLORS.length]);

const at = (deg: number, r: number) => {
  const a = ((deg - 90) * Math.PI) / 180;
  return `${(100 + r * Math.cos(a)).toFixed(2)} ${(100 + r * Math.sin(a)).toFixed(2)}`;
};
const BULBS = 24;
/** Aro dorado (Skool) o plateado (los demás). */
const RIM = [
  ["#fff0b0", "#f2bf3a", "#a86a0c", "#ffd968", "#8a5406"],
  ["#ffffff", "#c9d3e6", "#76839f", "#eef3fb", "#5b6784"],
] as const;

export type WheelHandle = {
  /** Coge impulso hacia atrás y sale disparada; sigue girando hasta saber dónde parar. */
  start: () => void;
  /** Frena despacio hasta esa casilla. */
  land: (slot: number, done: () => void) => void;
  /** Algo ha fallado: vuelve a girar despacito. */
  cancel: () => void;
};
type Mode = "idle" | "wind" | "run" | "brake" | "still";

const IDLE = 9; // grados por segundo mientras espera
const FAST = 980;

/** La ruleta. El trozo 0 empieza arriba y siguen en el sentido del reloj. El movimiento va fotograma a fotograma, sin pasar por React. */
export default function Wheel({ labels, gold, state, won, ref }: { labels: string[]; gold: boolean; state: "idle" | "spin" | "win"; won: number | null; ref?: React.Ref<WheelHandle> }) {
  const disc = useRef<HTMLDivElement>(null);
  const pointer = useRef<SVGSVGElement>(null);
  const m = useRef({ mode: "idle" as Mode, a: 0, v: IDLE, t0: 0, from: 0, dist: 0, dur: 0, slot: null as number | null, done: null as (() => void) | null });
  const size = 360 / labels.length;

  useImperativeHandle(ref, () => ({
    start: () => Object.assign(m.current, { mode: "wind", t0: performance.now(), from: m.current.a, slot: null, done: null }),
    land: (slot, done) => Object.assign(m.current, { slot, done }),
    cancel: () => Object.assign(m.current, { mode: "idle", v: IDLE, slot: null, done: null }),
  }));

  useEffect(() => {
    const s = m.current;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    let last = performance.now();
    let tilt = 0;
    let tiltV = 0;
    let lastTick = 0;
    const stopAt = (slot: number) => (((360 - (slot + 0.22 + Math.random() * 0.56) * size) % 360) + 360) % 360;
    const frame = (t: number) => {
      const dt = Math.min(0.05, (t - last) / 1000);
      last = t;
      const before = s.a;
      if (calm) {
        if (s.slot !== null && s.mode !== "still") {
          s.a = stopAt(s.slot);
          s.mode = "still";
          s.done?.();
        }
      } else if (s.mode === "idle") s.a += IDLE * dt;
      else if (s.mode === "wind") {
        const p = Math.min(1, (t - s.t0) / 520);
        s.a = s.from - 26 * (1 - (1 - p) ** 3);
        if (p === 1) Object.assign(s, { mode: "run", v: 0, t0: t });
      } else if (s.mode === "run") {
        s.v = Math.min(FAST, s.v + 2600 * dt);
        s.a += s.v * dt;
        if (s.slot !== null && s.v === FAST && t - s.t0 > 900) {
          // Frenada: la velocidad empalma justo con la que lleva y la última vuelta se hace muy lenta
          const need = (((stopAt(s.slot) - s.a) % 360) + 360) % 360;
          s.dist = need + 1080;
          s.dur = (4 * s.dist * 1000) / FAST;
          Object.assign(s, { mode: "brake", from: s.a, t0: t });
        }
      } else if (s.mode === "brake") {
        const p = Math.min(1, (t - s.t0) / s.dur);
        s.a = s.from + s.dist * (1 - (1 - p) ** 4);
        s.v = FAST * (1 - p) ** 3;
        if (p === 1 || s.dist * (1 - p) ** 4 < 0.05) {
          s.mode = "still";
          s.done?.();
        }
      }
      // Cada vez que una raya pasa por la flecha: «tic» y la flecha salta
      if (s.mode !== "idle" && s.mode !== "still" && Math.floor(before / size) !== Math.floor(s.a / size)) {
        tiltV -= s.mode === "wind" ? -180 : 160 + Math.min(320, s.v * 0.5);
        if (t - lastTick > 55) {
          sounds.tick();
          if (t - lastTick > 110) haptic(6);
          lastTick = t;
        }
      }
      tiltV += (-tilt * 620 - tiltV * 17) * dt;
      tilt = Math.max(-32, Math.min(32, tilt + tiltV * dt));
      if (disc.current) disc.current.style.transform = `rotate(${(s.a % 360).toFixed(3)}deg)`;
      if (pointer.current) pointer.current.style.transform = `rotate(${tilt.toFixed(2)}deg)`;
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [size]);

  return (
    <div data-state={state} className="rl-wheel relative aspect-square w-full">
      <span aria-hidden className="rl-glow" />
      {state === "win" && [0, 1, 2].map((i) => <span key={i} aria-hidden className="rl-ring" style={{ animationDelay: `${i * 160}ms` }} />)}
      {/* Recortada en redondo: al girar, las esquinas del dibujo ensanchaban la página en el móvil */}
      <div className="h-full w-full overflow-hidden rounded-full">
        <div ref={disc} className="h-full w-full will-change-transform">
          <svg viewBox="0 0 200 200" aria-hidden className="h-full w-full">
            <defs>
              {/* Volumen: cada casilla se aclara hacia fuera y se oscurece hacia el centro */}
              <radialGradient id="rl-vol" cx="100" cy="100" r="86" gradientUnits="userSpaceOnUse">
                <stop offset=".18" stopColor="#000" stopOpacity=".34" />
                <stop offset=".62" stopColor="#000" stopOpacity="0" />
                <stop offset=".9" stopColor="#fff" stopOpacity=".2" />
                <stop offset="1" stopColor="#000" stopOpacity=".22" />
              </radialGradient>
            </defs>
            <circle cx="100" cy="100" r="99" fill="#14161f" />
            {labels.map((t, i) => (
              <g key={i} className="rl-slice" data-off={state === "win" && won !== i}>
                <path d={`M100 100 L${at(i * size, 86)} A86 86 0 0 1 ${at((i + 1) * size, 86)} Z`} fill={sliceColor(labels, i)} />
                {t && (
                  <text transform={`rotate(${(i + 0.5) * size} 100 100) translate(100 36)`} textAnchor="middle" dominantBaseline="middle" fill="#14161f" fontSize={23} fontWeight="900" letterSpacing="-1">
                    {t}
                  </text>
                )}
              </g>
            ))}
            <circle cx="100" cy="100" r="86" fill="url(#rl-vol)" />
            {labels.map((_, i) => (
              <line key={i} x1="100" y1="100" x2={at(i * size, 86).split(" ")[0]} y2={at(i * size, 86).split(" ")[1]} stroke={RIM[gold ? 0 : 1][1]} strokeWidth="1.8" />
            ))}
          </svg>
        </div>
      </div>
      {/* Lo que no gira: el aro de metal y el brillo del cristal */}
      <svg viewBox="0 0 200 200" aria-hidden className="absolute inset-0 h-full w-full">
        <defs>
          <linearGradient id="rl-rim" x1="0" y1="0" x2="1" y2="1">
            {RIM[gold ? 0 : 1].map((c, i, all) => (
              <stop key={i} offset={i / (all.length - 1)} stopColor={c} />
            ))}
          </linearGradient>
          <linearGradient id="rl-gloss" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fff" stopOpacity=".42" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
        </defs>
        <circle cx="100" cy="100" r="93" fill="none" stroke="url(#rl-rim)" strokeWidth="13" />
        <circle cx="100" cy="100" r="86.5" fill="none" stroke="#000" strokeOpacity=".35" strokeWidth="1.4" />
        <path d="M22 84 A80 80 0 0 1 178 84 Q100 58 22 84Z" fill="url(#rl-gloss)" />
      </svg>
      {/* Bombillas del borde: dos grupos que se turnan */}
      {[0, 1].map((k) => (
        <svg key={k} viewBox="0 0 200 200" aria-hidden className={`rl-bulbs absolute inset-0 h-full w-full ${k ? "rl-b" : ""}`}>
          {Array.from({ length: BULBS / 2 }, (_, i) => {
            const [x, y] = at(((i * 2 + k + 0.5) * 360) / BULBS, 93).split(" ");
            return <circle key={i} cx={x} cy={y} r="2.9" fill="#fff" />;
          })}
        </svg>
      ))}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/app/logo-192.png" alt="" className="rl-hub absolute left-1/2 top-1/2 h-[23%] w-[23%] rounded-full" />
      {/* La flecha: fija arriba, señala el premio */}
      <svg ref={pointer} viewBox="0 0 40 46" aria-hidden className="rl-pointer absolute -top-[5%] left-[43%] w-[14%] origin-[50%_15%]">
        <path d="M7 4h26a4 4 0 0 1 3.6 5.8L22.5 40a2.8 2.8 0 0 1-5 0L3.4 9.8A4 4 0 0 1 7 4z" fill="#14161f" stroke="#fff" strokeWidth="3.5" strokeLinejoin="round" />
      </svg>
    </div>
  );
}
