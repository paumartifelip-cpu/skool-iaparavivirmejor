"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { vmSeen } from "@/lib/core/client-actions";
import { fireworks, haptic, sounds } from "@/lib/core/fx";
import { useFreshGuard } from "@/lib/core/use-fresh-guard";
import { cutoutPixels } from "@/lib/game/cutout";
import { KIND_COLOR, TIERS, type Tier } from "@/lib/game/vm-rules";
import s from "./VmBuyReveal.module.css";

export type BuyRevealChar = {
  id: string;
  name: string;
  image: string | null;
  tier: Tier;
  band?: string;
  ability: string;
  text: string;
  kind: keyof typeof KIND_COLOR;
};
/** La imagen ya preparada: recortada de su fondo (si se pudo) y sus colores principales. */
export type RevealArt = { src: string | null; cut: boolean; colors: string[] };

const cache = new Map<string, Promise<RevealArt>>();

/**
 * Prepara la imagen del personaje para la animación (se llama al pulsar «Comprar», mientras el servidor contesta).
 * Nunca falla: si no se puede recortar, devuelve la imagen tal cual.
 */
export function prepareReveal(src: string | null): Promise<RevealArt> {
  if (!src || typeof window === "undefined") return Promise.resolve({ src, cut: false, colors: [] });
  let p = cache.get(src);
  if (!p) {
    p = cutImage(src).catch(() => ({ src, cut: false, colors: [] }));
    cache.set(src, p);
  }
  return p;
}

async function cutImage(src: string): Promise<RevealArt> {
  const img = new window.Image();
  img.src = src;
  await img.decode();
  const w = 600;
  const h = Math.round((w * img.naturalHeight) / img.naturalWidth) || 800;
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  const ctx = cv.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("sin canvas");
  ctx.drawImage(img, 0, 0, w, h);
  const data = ctx.getImageData(0, 0, w, h);
  const r = cutoutPixels(data.data, w, h);
  if (!r.ok) return { src, cut: false, colors: [] };
  ctx.putImageData(data, 0, 0);
  const blob = await new Promise<Blob | null>((res) => cv.toBlob(res, "image/webp", 0.9));
  if (!blob) throw new Error("sin imagen");
  return { src: URL.createObjectURL(blob), cut: true, colors: r.colors };
}

// Si la imagen no da colores, los de su forma
const TIER_COLORS: Record<Tier, string[]> = {
  oro: ["#ffd60a", "#ffb340", "#fff1a8"],
  plata: ["#9fc4ff", "#e3e9f1", "#c9d4e2"],
  comun: ["#7fb2ff", "#ffd60a", "#ff8fb1"],
};
const RAYS: Record<Tier, number> = { oro: 0.75, plata: 0.6, comun: 0.5 };
// Etiqueta de la forma: el color de fondo y el del texto se distinguen por lo claro u oscuro (Pau es daltónico)
const BADGE: Record<Tier, CSSProperties> = {
  oro: { background: "#ffd60a", color: "#1c1400" },
  plata: { background: "#e3e9f1", color: "#0b1220" },
  comun: { background: "rgba(255,255,255,.16)", color: "#fff", boxShadow: "inset 0 0 0 1.5px rgba(255,255,255,.45)" },
};

/** Azar fijo (siempre igual para el mismo número): el confeti no cambia en cada pintado. */
const rnd = (i: number, k: number) => {
  const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
  return x - Math.floor(x);
};
const BITS = Array.from({ length: 64 }, (_, i) => {
  const a = (i / 64) * Math.PI * 2 + rnd(i, 1) * 0.6;
  const dist = 130 + rnd(i, 2) * 230;
  const long = rnd(i, 3) > 0.45;
  return {
    x: Math.cos(a) * dist,
    y: Math.sin(a) * dist * 0.85 - 60,
    r: (rnd(i, 4) - 0.5) * 900,
    w: long ? 8 : 10,
    h: long ? 16 : 10,
    br: long ? 2 : 99,
    d: rnd(i, 5) * 0.12,
    t: 1.5 + rnd(i, 6) * 0.9,
  };
});
const SPARKS = [
  { x: 8, y: 18, s: 30 },
  { x: 92, y: 12, s: 38 },
  { x: 100, y: 52, s: 24 },
  { x: 2, y: 62, s: 26 },
  { x: 86, y: 86, s: 30 },
  { x: 16, y: 92, s: 22 },
  { x: 54, y: -2, s: 26 },
];

const BOOM = 2100; // ms: el golpe (sale a todo color)
const DONE = 3400; // ms: ya se pueden tocar los botones

/**
 * Comprar un personaje, a lo grande (Pau, 17-12-2026: «cuando compro el personaje, debe haber una animación brutal»).
 * La pantalla se oscurece, baja un foco, la silueta cae dando vueltas, tiembla cargándose, destello,
 * sale a todo color estirándose y aplastándose, rayos, destellos y confeti de sus colores, el nombre letra a letra
 * y «¡Es tuyo!». Unos 3,4 s; tocar la pantalla lo salta al final. Con «reducir movimiento», directamente el final.
 */
export default function VmBuyReveal({ char, art, onTeam, onClose }: { char: BuyRevealChar; art: RevealArt; onTeam: () => void; onClose: () => void }) {
  const [phase, setPhase] = useState<"show" | "done">(() => (matchMedia("(prefers-reduced-motion: reduce)").matches ? "done" : "show"));
  const [skipped, setSkipped] = useState(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const born = useRef(0);
  const boomed = useRef(false);
  const primary = useRef<HTMLButtonElement>(null);
  // Los botones, recién salidos, no hacen caso a los toques (un doble toque para saltar no cae en ellos)
  const { block } = useFreshGuard(phase, 450);
  // Un toque para saltar justo al salir (el segundo toque de un doble toque en «Comprar») no cuenta
  const skipGuard = useFreshGuard(0, 500);

  const colors = art.colors.length ? art.colors : TIER_COLORS[char.tier];
  const confetti = [...colors, TIERS[char.tier].color, "#ffffff"];

  function boom() {
    if (boomed.current) return;
    boomed.current = true;
    sounds.impact();
    if (char.tier === "oro") {
      sounds.legendary();
      setTimeout(() => fireworks(4), 250);
    } else {
      sounds.shimmer();
      sounds.fanfare();
    }
    haptic([30, 40, 80]);
  }

  // La página de debajo se queda quieta mientras está abierto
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

  // Ya se ha presentado aquí: en Mis personajes no vuelve a salir su pantalla de «¡Nuevo!»
  useEffect(() => {
    vmSeen([], [char.id]).catch(() => {});
  }, [char.id]);

  // Sonidos y vibración al compás de la animación
  useEffect(() => {
    born.current = performance.now();
    const at = (ms: number, fn: () => void) => timers.current.push(setTimeout(fn, ms));
    if (phase === "done") {
      boom();
      return;
    }
    sounds.riser(1.95);
    at(1250, () => {
      sounds.heartbeat();
      haptic(18);
    });
    at(BOOM, boom);
    const letters = char.name.replace(/\s/g, "").length;
    for (let i = 0; i < Math.min(letters, 18); i++) at(2400 + i * 55, sounds.tick);
    at(DONE, () => setPhase("done"));
    const list = timers.current;
    return () => list.forEach(clearTimeout);
    // Solo al salir
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (phase === "done") primary.current?.focus({ preventScroll: true });
  }, [phase]);

  function skip() {
    if (phase !== "show" || skipGuard.fresh()) return;
    timers.current.forEach(clearTimeout);
    timers.current = [];
    if (performance.now() - born.current < BOOM) boom();
    setSkipped(true);
    setPhase("done");
  }

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (phase === "show") skip();
      else onClose();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });

  const tier = TIERS[char.tier];
  const vars = {
    "--c1": colors[0],
    "--c2": colors[1] ?? colors[0],
    "--tier": tier.color,
    "--rays": RAYS[char.tier],
  } as CSSProperties;

  // Cada palabra entera (no se parte al cambiar de línea) y cada letra con su turno
  const words = char.name.split(" ").reduce<{ ch: string; i: number }[][]>((acc, w) => {
    const start = acc.reduce((n, x) => n + x.length, 0);
    acc.push(Array.from(w).map((ch, k) => ({ ch, i: start + k })));
    return acc;
  }, []);
  const nLetters = words.reduce((n, x) => n + x.length, 0);

  return createPortal(
    <div className={`${s.root} ${skipped ? s.skip : ""}`} style={vars} role="dialog" aria-modal aria-label={`¡${char.name} es tuyo!`} onClick={skip}>
      <div className={s.bg} />
      <div className={s.bgGlow} />
      <div className={s.beam} />
      <div className={s.rays}>
        <div className={s.raysSpin} />
      </div>

      <div className={s.stage}>
        <div className={s.floor} />
        <div className={s.aura} />
        <div className={s.ring} />
        <div className={`${s.ring} ${s.ring2}`} />
        <div className={s.drop}>
          <div className={s.charge}>
            <div className={s.pop}>
              {art.src && (
                <>
                  <div className={s.color}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={art.src} alt="" draggable={false} className={`${s.art} ${art.cut ? s.cut : s.card}`} />
                  </div>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={art.src} alt="" draggable={false} className={`${s.art} ${s.sil} ${art.cut ? "" : s.card}`} />
                </>
              )}
            </div>
          </div>
        </div>
        {SPARKS.map((p, i) => (
          <span key={i} className={s.spark} style={{ left: `${p.x}%`, top: `${p.y}%`, "--s": `${p.s}px`, "--d": `${i * 0.07}s` } as CSSProperties}>
            <svg viewBox="0 0 24 24" aria-hidden>
              <path d="M12 0c.9 6.6 4.5 10.6 12 12-7.5 1.4-11.1 5.4-12 12-.9-6.6-4.5-10.6-12-12C7.5 10.6 11.1 6.6 12 0Z" fill="#fff" />
            </svg>
          </span>
        ))}
        <div className={s.confetti} aria-hidden>
          {BITS.map((b, i) => (
            <span
              key={i}
              className={s.bit}
              style={
                {
                  "--x": `${b.x}px`,
                  "--y": `${b.y}px`,
                  "--r": `${b.r}deg`,
                  "--w": `${b.w}px`,
                  "--h": `${b.h}px`,
                  "--br": `${b.br}px`,
                  "--d": `${b.d}s`,
                  "--t": `${b.t}s`,
                  "--col": confetti[i % confetti.length],
                } as CSSProperties
              }
            />
          ))}
        </div>
      </div>

      <div className={s.text}>
        <span className={s.yours}>¡Es tuyo!</span>
        <h2 className={s.name}>
          {words.map((w, wi) => (
            <span key={wi}>
              {wi > 0 && " "}
              <span className="inline-block whitespace-nowrap">
                {w.map((l) => (
                  <span key={l.i} className={s.letter} style={{ "--i": l.i } as CSSProperties}>
                    {l.ch}
                  </span>
                ))}
              </span>
            </span>
          ))}
        </h2>
        <span className={s.badge} style={{ ...BADGE[char.tier], "--n": nLetters } as CSSProperties}>
          Personaje {char.tier === "comun" ? "normal" : `de ${tier.name}`}
          {char.band === "estrella" && " · Estrella"}
        </span>
        <p className={s.ability}>
          <b style={{ color: KIND_COLOR[char.kind] }}>{char.ability}:</b> {char.text}
        </p>
        <div
          className={s.actions}
          style={{ pointerEvents: phase === "done" ? "auto" : "none" }}
          onClickCapture={block}
          onClick={(e) => e.stopPropagation()}
        >
          <button ref={primary} type="button" className={s.primary} onClick={onTeam}>
            Ver mi equipo
          </button>
          <button type="button" className={s.secondary} onClick={onClose}>
            Seguir
          </button>
        </div>
      </div>

      {phase === "show" && <p className={s.hint}>Toca para verlo ya</p>}
    </div>,
    document.body,
  );
}
