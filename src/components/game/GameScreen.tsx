"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { sounds } from "@/lib/fx";
import { GAME_NAV, gameNavFor } from "@/lib/game-nav";

/**
 * Cada pantalla del juego, como un juego en la consola:
 * arriba la fila de juegos (el que estás viendo, destacado) y debajo su portada
 * con el título, cómo se juega en 3 pasos y su dibujo grande.
 * Con `compact` va la fila y un título; con `bare`, solo la fila: para pantallas que ya tienen su propia portada.
 * Minimalista, como la consola: pocas cajas, texto limpio y un solo dibujo grande.
 */
export default function GameScreen({
  eyebrow,
  title,
  steps,
  intro,
  aside,
  compact = false,
  bare = false,
  children,
}: {
  eyebrow: string;
  title: string;
  steps?: [string, string][];
  intro?: React.ReactNode;
  aside?: React.ReactNode;
  compact?: boolean;
  bare?: boolean;
  children: React.ReactNode;
}) {
  const path = usePathname();
  const me = gameNavFor(path);
  return (
    <div className="space-y-8">
      <GameSwitcher current={me?.href} />
      {bare ? null : compact ? (
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[13px] font-semibold uppercase tracking-[.22em] text-[#5eb0ff]">{eyebrow}</p>
            <h1 className="mt-1 text-[36px] font-bold leading-[1.05] tracking-[-0.03em] sm:text-[44px]">{title}</h1>
          </div>
          {aside}
        </header>
      ) : (
        <section className="relative overflow-hidden rounded-[32px]">
          <span className="absolute inset-0 opacity-40" style={{ background: me?.bg ?? "linear-gradient(160deg,#0a84ff,#0b2a6b)" }} />
          <span className="absolute inset-0 bg-[linear-gradient(90deg,rgba(7,10,23,.95)_0%,rgba(7,10,23,.78)_55%,rgba(7,10,23,.35)_100%)]" />
          <div className="relative grid items-center gap-8 p-7 sm:p-10 lg:grid-cols-[1fr_auto]">
            <div className="cr-rise min-w-0">
              <p className="text-[13px] font-semibold uppercase tracking-[.22em] text-[#5eb0ff]">{eyebrow}</p>
              <h1 className="mt-2 text-[38px] font-bold leading-[1.04] tracking-[-0.035em] sm:text-[50px]">{title}</h1>
              {intro && <div className="mt-3 max-w-[620px] text-[17px] leading-relaxed text-white/75">{intro}</div>}
              {steps && steps.length > 0 && (
                <ol className="mt-7 grid max-w-[760px] gap-x-8 gap-y-4 sm:grid-cols-3">
                  {steps.map(([t, d], i) => (
                    <li key={t} className="leading-snug">
                      <span className="text-[13px] font-semibold tabular-nums text-white/40">{i + 1}</span>
                      <b className="mt-0.5 block text-[15px] font-semibold">{t}</b>
                      <span className="mt-0.5 block text-[14px] text-white/55">{d}</span>
                    </li>
                  ))}
                </ol>
              )}
              {aside && <div className="mt-5">{aside}</div>}
            </div>
            {me && (
              <span
                className="cr-float relative mx-auto hidden h-[176px] w-[176px] place-items-center rounded-[40px] text-[92px] shadow-[0_40px_90px_-20px_rgba(0,0,0,.8)] lg:grid"
                style={{ background: me.bg }}
                aria-hidden
              >
                <span className="absolute inset-0 rounded-[40px] bg-[radial-gradient(circle_at_30%_15%,rgba(255,255,255,.35),transparent_55%)]" />
                <span className="relative drop-shadow-[0_10px_25px_rgba(0,0,0,.45)]">{me.emoji}</span>
              </span>
            )}
          </div>
        </section>
      )}
      {children}
    </div>
  );
}

/** Fila de juegos de arriba: volver al inicio del juego y saltar a cualquier otro. */
function GameSwitcher({ current }: { current?: string }) {
  const row = useRef<HTMLDivElement>(null);
  // Que el juego que estás viendo quede a la vista en la fila
  useEffect(() => {
    // (sin scrollIntoView: movería también la página entera hacia un lado)
    const box = row.current;
    const el = box?.querySelector<HTMLElement>("[data-on='true']");
    if (box && el) box.scrollLeft = el.offsetLeft - box.clientWidth / 2 + el.clientWidth / 2;
  }, [current]);
  return (
    <nav className="flex items-center gap-3" aria-label="Juegos">
      <Link href="/juego" className="flex shrink-0 items-center gap-1.5 rounded-full bg-white/10 px-4 py-2 text-[14px] font-semibold text-white/85 hover:bg-white/20">
        <span className="text-[18px] leading-none">‹</span> Juego
      </Link>
      <div ref={row} className="-mb-7 -mt-3 min-w-0 flex-1 overflow-x-auto pb-7 pt-3 [mask-image:linear-gradient(90deg,#000_92%,transparent)] [scrollbar-width:none]">
        <div className="flex w-max items-center gap-2.5 px-1">
          {GAME_NAV.map((g) => {
            const on = g.href === current;
            return (
              <Link
                key={g.href}
                href={g.href}
                title={g.name}
                data-on={on}
                onMouseEnter={() => !on && sounds.pop()}
                className={`group relative grid shrink-0 place-items-center rounded-[16px] transition duration-300 ${
                  on ? "h-[54px] w-[54px] text-[28px] outline outline-[3px] outline-offset-[3px] outline-white" : "h-[46px] w-[46px] text-[22px] opacity-75 hover:scale-110 hover:opacity-100"
                }`}
                style={{ background: g.bg }}
              >
                <span className="drop-shadow-[0_3px_6px_rgba(0,0,0,.4)]">{g.emoji}</span>
                <span className="pointer-events-none absolute -bottom-6 left-1/2 hidden -translate-x-1/2 whitespace-nowrap text-[11px] font-semibold text-white/80 group-hover:block">{g.name}</span>
              </Link>
            );
          })}
        </div>
      </div>
    </nav>
  );
}
