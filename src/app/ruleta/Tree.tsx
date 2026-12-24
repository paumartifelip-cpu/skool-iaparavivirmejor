"use client";

import { GIFTS, type Prize } from "@/lib/ruleta/prizes";
import Snow from "./Snow";

/** Dónde está cada lucecita en el dibujo del árbol (en % de ancho y alto): los destellos parpadean justo encima. */
const LIGHTS = [[43.1,16.8],[57.1,17.3],[48.2,17.4],[53.3,19.1],[63.1,27.2],[50.6,28.2],[60.2,28.7],[36.5,29],[37.9,31.1],[55.4,31.1],[46.3,36.5],[32.7,38.2],[52.4,38.7],[67.8,38.9],[39.6,39.7],[34.5,40.9],[63.4,42.5],[47,42.9],[76.2,46.9],[25,50.1],[73.8,50.6],[68.9,50.7],[45,51],[28.3,53.7],[51.3,54.4],[34.3,55.6],[58.7,55.9],[76.3,59.8],[23.6,60.2],[73,61.3],[20.1,63],[79.2,64],[32.2,64],[61.1,65.7],[51,66.3],[23,66.4],[74.8,66.6],[36.3,68.4],[84.3,72.3],[15.5,72.4],[79.6,74.3],[29.5,75.4],[63.2,76.8],[36,77.3],[79.5,78.5],[19.8,78.6],[64.8,80],[71.4,81.1],[51.3,81.8],[41.8,82.4]]; // prettier-ignore

export const giftName = (i: number) => `Regalo ${i + 1}`;

/** Una caja: la caja y su tapa van por separado para que la tapa pueda saltar. */
export function Box({ n, className = "" }: { n: number; className?: string }) {
  return (
    <span className={`tr-box ${className}`}>
      <span className="tr-inside" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/arbol/caja${n + 1}.webp`} alt="" draggable={false} className="tr-base" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/arbol/tapa${n + 1}.webp`} alt="" draggable={false} className="tr-lid" />
    </span>
  );
}

/**
 * El salón con el árbol. Las luces se encienden de abajo arriba con cada regalo abierto, y con el último brilla la estrella.
 * Los regalos caen la primera vez que se llega al árbol.
 */
export default function Tree({ lit, prizes, gifts, busy, nudge, onGift }: { lit: number; prizes: Prize[]; gifts: boolean; busy: number | null; nudge: number | null; onGift: (i: number) => void }) {
  return (
    <div className="tr-scene">
      <div className="tr-camera">
        <picture>
          <source media="(min-aspect-ratio: 1/1)" srcSet="/arbol/salon.webp" />
          <img src="/arbol/salon-movil.webp" alt="" fetchPriority="high" className="tr-room" />
        </picture>
        <div aria-hidden className="tr-tree" style={{ "--lit": lit } as React.CSSProperties} data-full={lit >= 1}>
          <span className="tr-halo" />
          <span className="tr-floor" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/arbol/arbol.webp" alt="" draggable={false} className="tr-off" />
          <span className="tr-on">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/arbol/arbol.webp" alt="" draggable={false} />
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
        {gifts && (
          <div className="tr-gifts">
            {Array.from({ length: GIFTS }, (_, i) => {
              const p = prizes.find((x) => x.gift === i);
              const what = p ? `${giftName(i)}, abierto: ${p.bonus ? "20 dólares" : (p.story?.title ?? "un cuento")}` : `Abrir el ${giftName(i).toLowerCase()}`;
              return (
                <button key={i} type="button" data-gift={i} data-open={!!p} data-busy={busy === i} data-nudge={nudge === i} disabled={busy !== null} aria-label={what} onClick={() => onGift(i)} className={`tr-gift tr-g${i}`}>
                  <Box n={i} />
                  {p && <span aria-hidden className="tr-done">✓</span>}
                </button>
              );
            })}
          </div>
        )}
      </div>
      <Snow />
      <div aria-hidden className="tr-shade" />
    </div>
  );
}
