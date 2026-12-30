"use client";

/* eslint-disable @next/next/no-img-element -- imágenes fijas ya ligeras, colocadas a mano */

import { useEffect, useRef } from "react";
import { sounds } from "@/lib/core/fx";
import { dayOf, GIFTS, type Prize } from "@/lib/ruleta/prizes";
import { sparks } from "./magic";
import Snow from "./Snow";

/** Dónde está cada lucecita en el dibujo del árbol (en % de ancho y alto): los destellos parpadean justo encima. */
const LIGHTS = [[43.1,16.8],[57.1,17.3],[48.2,17.4],[53.3,19.1],[63.1,27.2],[50.6,28.2],[60.2,28.7],[36.5,29],[37.9,31.1],[55.4,31.1],[46.3,36.5],[32.7,38.2],[52.4,38.7],[67.8,38.9],[39.6,39.7],[34.5,40.9],[63.4,42.5],[47,42.9],[76.2,46.9],[25,50.1],[73.8,50.6],[68.9,50.7],[45,51],[28.3,53.7],[51.3,54.4],[34.3,55.6],[58.7,55.9],[76.3,59.8],[23.6,60.2],[73,61.3],[20.1,63],[79.2,64],[32.2,64],[61.1,65.7],[51,66.3],[23,66.4],[74.8,66.6],[36.3,68.4],[84.3,72.3],[15.5,72.4],[79.6,74.3],[29.5,75.4],[63.2,76.8],[36,77.3],[79.5,78.5],[19.8,78.6],[64.8,80],[71.4,81.1],[51.3,81.8],[41.8,82.4]]; // prettier-ignore

/** Qué enciende cada regalo, por orden, en pantalla ancha y en móvil (allí no se ven la chimenea ni la lámpara). El séptimo, el árbol. En arbol.css, --l1 a --l6. */
export const LIGHTS_ORDER = { wide: ["hearth", "lamp", "window", "branches", "stars", "string"], tall: ["branches", "stars", "window", "star", "curtain", "string"] };
/** Bombillas de la guirnalda de arriba, en dos ondas: x en % del ancho; y, en % de su alto. */
const STRING = Array.from({ length: 14 }, (_, i) => { const x = 3.5 + i * 7.15, t = (x % 50) / 50; return [x, 4 * t * (1 - t) * 100]; });
/** Luces que bajan por las cortinas (móvil), en % del dibujo del salón. */
const BULBS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].flatMap((i) => [18.5, 22.5, 26.5, 73.5, 77.5, 81.5].map((x, k) => [x + Math.sin(i * 1.9 + k) * 0.9, 20 + i * 4.7 + (k % 3) * 1.6]));

/** Los dibujos que más pesan van en AVIF (la mitad de peso y se ven igual); quien no lo entienda, en WebP. */
const Light = ({ name }: { name: string }) => (
  <picture className="contents">
    <source type="image/avif" srcSet={`/arbol/${name}.avif`} />
    <img src={`/arbol/${name}.webp`} alt="" draggable={false} fetchPriority="low" />
  </picture>
);

function Room({ night }: { night?: boolean }) {
  const f = night ? "-noche" : "";
  return (
    <picture>
      {!night && <source media="(min-aspect-ratio: 1/1)" type="image/avif" srcSet="/arbol/salon.avif" />}
      <source media="(min-aspect-ratio: 1/1)" srcSet={`/arbol/salon${f}.webp`} />
      {!night && <source type="image/avif" srcSet="/arbol/salon-movil.avif" />}
      <img src={`/arbol/salon-movil${f}.webp`} alt="" fetchPriority={night ? "high" : undefined} />
    </picture>
  );
}

/** Orden de caída (primero los tres de detrás) y cuándo toca el suelo cada uno, en ms. Igual que en arbol.css. */
const FALL = [0, 2, 1, 3, 6, 4, 5];
const LAND = (turn: number) => 700 + turn * 240 + 500;

export const giftName = (i: number) => `Regalo del ${dayOf(i)}`;

/** Una caja (hay cinco dibujos: el sexto y el séptimo repiten): la caja, el papel de seda de dentro y la tapa van por separado para que la tapa pueda saltar. */
export function Box({ n: gift }: { n: number }) {
  const n = gift % 5;
  return (
    <span className="tr-box">
      <span className="tr-inside" />
      <img src="/arbol/papel.webp" alt="" draggable={false} className="tr-paper" />
      <img src={`/arbol/caja${n + 1}.webp`} alt="" draggable={false} className="tr-base" />
      <img src={`/arbol/tapa${n + 1}.webp`} alt="" draggable={false} className="tr-lid" />
    </span>
  );
}

/**
 * El salón a oscuras con el árbol apagado. Cada regalo abierto enciende una cosa (LIGHTS_ORDER) y el séptimo, el árbol entero.
 * today: el regalo que se abre hoy. can: los que puede abrir ahora (quien llega tarde, también los de antes); los demás salen apagados.
 * Los regalos caen la primera vez que se llega al árbol, uno detrás de otro.
 */
export default function Tree({ today, can, lights, prizes, gifts, busy, nudge, onGift }: { today: number; can: number[]; lights: number; prizes: Prize[]; gifts: boolean; busy: number | null; nudge: number | null; onGift: (i: number) => void }) {
  const lit = lights >= GIFTS ? 1 : 0;
  const row = useRef<HTMLDivElement>(null);
  // Cada caída: golpe suave y un soplo de nieve
  useEffect(() => {
    if (!gifts || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const act = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation;
    const ts = FALL.map((g, turn) =>
      setTimeout(() => {
        const r = row.current?.querySelector(`[data-gift="${g}"]`)?.getBoundingClientRect();
        if (!r) return;
        if (act?.hasBeenActive) {
          sounds.thud();
          sounds.bells(0.5);
        }
        sparks({ x: r.left + r.width / 2, y: r.bottom - 4 }, 16, { speed: 190, flat: 0.25, up: 50, g: 90, life: 0.8, size: 12, tint: 1 });
      }, LAND(turn)),
    );
    return () => ts.forEach(clearTimeout);
  }, [gifts]);

  return (
    <div className="tr-scene" data-lights={lights} style={Object.fromEntries([1, 2, 3, 4, 5, 6, 7].map((k) => [`--l${k}`, lights >= k ? 1 : 0])) as React.CSSProperties}>
      <div className="tr-camera">
        <div aria-hidden className="tr-room">
          <Room night />
          <span className="tr-zone tr-all"><Room /></span>
          <span className="tr-zone tr-hearth tr-wide"><Room /><i className="tr-fire" /></span>
          <span className="tr-zone tr-lamp tr-wide"><Room /></span>
          <span className="tr-zone tr-window"><Room /></span>
          <span className="tr-zone tr-curtain tr-tall">
            <Room />
            {BULBS.map(([x, y], i) => (
              <i key={i} style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${(i % 5) * -0.55}s` }} />
            ))}
          </span>
          <b data-light="hearth" className="tr-wide" style={{ left: "4%", top: "70%" }} />
          <b data-light="lamp" className="tr-wide" style={{ left: "82.8%", top: "51%" }} />
          <b data-light="window" style={{ left: "50%", top: "30%" }} />
          <b data-light="curtain" className="tr-tall" style={{ left: "24%", top: "45%" }} />
        </div>
        <div aria-hidden className="tr-string">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none"><path d="M0 0Q25 200 50 0Q75 200 100 0" /></svg>
          {STRING.map(([x, y], i) => (
            <i key={i} style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${(i % 4) * -0.6}s` }} />
          ))}
          <b data-light="string" style={{ left: "75%", top: "100%" }} />
        </div>
        <div aria-hidden className="tr-stars">
          {[0, 1, 2].map((i) => (
            <span key={i}><img src="/arbol/estrella-noche.webp" alt="" fetchPriority="low" /><img src="/arbol/estrella.webp" alt="" fetchPriority="low" /></span>
          ))}
          <b data-light="stars" className="tr-at1" />
          <b data-light="star" className="tr-at2" />
        </div>
        <div aria-hidden className="tr-tree" style={{ "--lit": lit } as React.CSSProperties} data-full={lit >= 1} data-shake={gifts}>
          <span className="tr-halo" />
          <span className="tr-floor" />
          <div className="tr-body">
            <Light name="arbol-noche" />
            <span className="tr-on">
              <Light name="arbol" />
              {[0, 1, 2].map((k) => (
                <span key={k} className="tr-lights" style={{ animationDelay: `${k * -0.9}s` }}>
                  {LIGHTS.filter((_, i) => i % 3 === k).map(([x, y]) => (
                    <i key={`${x}-${y}`} style={{ left: `${x}%`, top: `${y}%` }} />
                  ))}
                </span>
              ))}
            </span>
            <span className="tr-star" />
          </div>
        </div>
        {/* Detrás de los regalos: un copo encima de un número lo hacía parecer otro */}
        <Snow />
        {gifts && (
          <div ref={row} className="tr-gifts">
            {Array.from({ length: GIFTS }, (_, i) => {
              const p = prizes.find((x) => x.gift === i);
              const what = p ? `${giftName(i)}, abierto: ${p.story?.title ?? "un cuento"}` : `${giftName(i)}: ${can.includes(i) ? "ábrelo" : i < today && today >= 0 ? "bloqueado, ese día ya pasó" : "todavía no se abre"}`;
              return (
                <button key={i} type="button" data-gift={i} data-open={!!p} data-day={p || can.includes(i) ? "hoy" : i < today ? "paso" : "falta"} data-busy={busy === i} data-nudge={nudge === i} aria-disabled={busy !== null} aria-label={what} onClick={() => onGift(i)} className={`tr-gift tr-g${i}`}>
                  <span className="tr-shadow" />
                  <Box n={i} />
                  <span aria-hidden className="tr-day">{p ? "✓" : dayOf(i)}</span>
                  {/* Quien no entró ese día ya no lo puede abrir */}
                  {!p && i < today && !can.includes(i) && <svg aria-hidden viewBox="0 0 24 24" className="tr-lock"><path d="M7 10V7.5a5 5 0 0 1 10 0V10" fill="none" stroke="#fffdf6" strokeWidth="2.8" /><rect x="3.5" y="9.5" width="17" height="12.5" rx="3" fill="#fffdf6" /><circle cx="12" cy="15.5" r="2" fill="#14161f" /></svg>}
                </button>
              );
            })}
          </div>
        )}
      </div>
      <div aria-hidden className="tr-shade" />
      <div aria-hidden className="tr-garland"><i /><i /><b data-light="branches" style={{ right: "14%", top: "30%" }} /></div>
    </div>
  );
}
