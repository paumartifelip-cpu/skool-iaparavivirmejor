"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import GameIcon from "@/components/game/GameIcon";
import { sounds } from "@/lib/core/fx";

export type Tile = {
  id: string;
  href: string;
  title: string;
  status: string; // lo que pasa ahora («Sale en 1:25», «3 regalos»…)
  about: string; // qué es, en una frase
  how: string[]; // cómo se juega, en 2–3 pasos cortos
  open: boolean;
  when: string; // si está bloqueado: cuándo se abre
  left: string; // y qué le falta
  badge: number; // avisos pendientes (puntito con número)
  bg: string; // fondo de la carátula
  images: string[]; // imágenes para la carátula (cromos, portada…)
  emoji: string;
};

/** Cuenta atrás en vivo (sin desajustes entre servidor y navegador). */
export function Countdown({ serverNow, target }: { serverNow: number; target: string }) {
  const [now, setNow] = useState(serverNow);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const ms = Math.max(0, Date.parse(target) - now);
  const h = Math.floor(ms / 36e5);
  const m = Math.floor((ms % 36e5) / 6e4);
  const s = Math.floor((ms % 6e4) / 1000);
  return <span className="tabular-nums">{`${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`}</span>;
}

function Cover({ t }: { t: Tile }) {
  return (
    <div className="absolute inset-0 overflow-hidden rounded-[22px]" style={{ background: t.bg }}>
      {t.images.length === 1 && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={t.images[0]} alt="" className="absolute inset-0 h-full w-full object-cover opacity-90" style={{ objectPosition: "50% 25%" }} />
      )}
      {t.images.length > 1 && (
        <div className="absolute inset-x-0 top-[16%] flex justify-center">
          {t.images.slice(0, 3).map((src, i) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={i}
              src={src}
              alt=""
              className="h-[120px] w-[86px] rounded-xl object-cover shadow-[0_12px_30px_rgba(0,0,0,.5)] ring-2 ring-white/70"
              style={{ transform: `rotate(${(i - 1) * 12}deg) translateY(${Math.abs(i - 1) * 10}px)`, margin: "0 -14px", zIndex: i === 1 ? 2 : 1 }}
            />
          ))}
        </div>
      )}
      {t.images.length === 0 && (
        <span className="absolute inset-x-0 top-[22%] text-center text-[76px] drop-shadow-[0_10px_30px_rgba(0,0,0,.5)]">{t.emoji}</span>
      )}
      <div className="absolute inset-0 bg-[linear-gradient(180deg,transparent_45%,rgba(0,0,0,.85))]" />
    </div>
  );
}

/** Fila de juegos tipo consola: al pasar por una tarjeta, se ilumina y abajo se explica qué es. */
export default function GameHub({ tiles }: { tiles: Tile[] }) {
  const [on, setOn] = useState(0);
  const row = useRef<HTMLDivElement>(null);
  const t = tiles[on];
  const slide = (dir: number) => {
    sounds.pop();
    row.current?.scrollBy({ left: dir * row.current.clientWidth * 0.8, behavior: "smooth" });
  };

  function focus(i: number) {
    if (i === on) return;
    setOn(i);
    sounds.pop();
  }

  return (
    <section>
      <div className="flex items-center gap-3">
        <h2 className="text-[22px] font-bold tracking-[-0.01em]">Juegos</h2>
        <span className="text-[14px] text-white/50">{tiles.length} · desliza para ver todos</span>
        <span className="ml-auto flex gap-2">
          <button onClick={() => slide(-1)} aria-label="Anteriores" className="grid h-10 w-10 place-items-center rounded-full bg-white/10 text-[22px] hover:bg-white/20">
            ‹
          </button>
          <button onClick={() => slide(1)} aria-label="Siguientes" className="grid h-10 w-10 place-items-center rounded-full bg-white/10 text-[22px] hover:bg-white/20">
            ›
          </button>
        </span>
      </div>
      <div ref={row} className="-mx-5 mt-4 overflow-x-auto px-5 pb-8 pt-4 [mask-image:linear-gradient(90deg,#000_88%,transparent)] [scrollbar-width:none]">
        <div className="flex w-max gap-5">
          {tiles.map((x, i) => (
            <Link
              key={x.id}
              href={x.href}
              onMouseEnter={() => focus(i)}
              onFocus={() => focus(i)}
              data-on={i === on}
              className="game-tile relative block h-[250px] w-[180px] shrink-0 rounded-[22px] sm:h-[280px] sm:w-[200px]"
            >
              <Cover t={x} />
              {!x.open && (
                <span className="absolute inset-0 grid place-items-center rounded-[22px] bg-black/55 backdrop-blur-[2px]">
                  <span className="grid h-12 w-12 place-items-center rounded-full bg-white/15 text-white">
                    <GameIcon name="lock" size={22} />
                  </span>
                </span>
              )}
              {x.badge > 0 && (
                <span className="absolute -right-2 -top-2 grid h-7 min-w-7 place-items-center rounded-full bg-[#ff2d55] px-2 text-[13px] font-bold text-white shadow-[0_4px_14px_rgba(255,45,85,.6)]">
                  {x.badge}
                </span>
              )}
              <span className="absolute inset-x-0 bottom-0 p-4">
                <b className="block text-[18px] leading-tight">{x.title}</b>
                <span className="mt-0.5 block text-[13px] text-white/75">{x.open ? x.status : x.when}</span>
              </span>
            </Link>
          ))}
        </div>
      </div>

      {/* Lo que tienes seleccionado, explicado */}
      <div key={t.id} className="cr-rise grid gap-6 rounded-[26px] bg-white/[.06] p-6 ring-1 ring-white/10 backdrop-blur-xl md:grid-cols-[1.1fr_1fr] md:items-center">
        <div>
          <p className="text-[13px] font-semibold uppercase tracking-[.2em] text-[#5eb0ff]">{t.open ? t.status : "Bloqueado"}</p>
          <h3 className="mt-1 text-[30px] font-bold tracking-[-0.02em]">{t.title}</h3>
          <p className="mt-1 text-[17px] text-white/80">{t.about}</p>
          {t.open ? (
            <Link
              href={t.href}
              className="mt-5 inline-flex items-center gap-2 game-cta rounded-full px-6 py-2.5 text-[16px] font-semibold text-[#070a17] transition hover:scale-[1.03]"
            >
              Jugar <span aria-hidden>›</span>
            </Link>
          ) : (
            <p className="mt-5 inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-[15px] text-white/85">
              <GameIcon name="lock" size={16} /> Se abre {t.when.toLowerCase()} · {t.left}
            </p>
          )}
        </div>
        <ol className="space-y-2.5">
          {t.how.map((h, i) => (
            <li key={h} className="flex items-start gap-3 text-[15px] text-white/85">
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-white/15 text-[12px] font-bold">{i + 1}</span>
              {h}
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
