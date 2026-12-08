"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import Coin from "@/components/rewards/coins/Coin";
import { claimLevel } from "@/lib/core/client-actions";
import { fireworks, sounds } from "@/lib/core/fx";
import type { LevelPrize } from "@/lib/game/vm-rules";
import CoinText from "@/components/rewards/coins/CoinText";

type L = { level: number; prize: LevelPrize; state: "recogido" | "listo" | "cerrado" };

const two = (n: number) => String(n).padStart(2, "0");

/**
 * Los premios del 02 al 100 como un pase de temporada: una fila que se desliza de lado, con el premio de cada nivel
 * arriba y la barra de progreso debajo (azul hasta tu nivel). Estilo claro y plano (Google), sin brillos ni degradados.
 */
export default function PassportLevels({ levels, current, ready, admin }: { levels: L[]; current: number; ready: number; admin: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [got, setGot] = useState<string[] | null>(null);
  const [error, setError] = useState("");
  const track = useRef<HTMLOListElement | null>(null);

  // Al entrar, el pase se abre por tu nivel (solo se mueve la fila, no la página)
  useEffect(() => {
    const el = track.current;
    const here = el?.querySelector<HTMLElement>(`[data-level="${Math.min(current + 1, 100)}"]`);
    if (el && here) el.scrollLeft = here.offsetLeft - el.clientWidth / 2 + here.clientWidth / 2;
  }, [current]);

  const slide = (dir: -1 | 1) => track.current?.scrollBy({ left: dir * track.current.clientWidth * 0.8, behavior: "smooth" });

  function claim(which: number | "todos") {
    setError("");
    start(async () => {
      try {
        const r = await claimLevel(which);
        sounds.coins();
        fireworks(r.got.length > 1 ? 4 : 2);
        setGot(r.got);
        router.refresh();
      } catch (e) {
        sounds.wrong();
        setError(e instanceof Error ? e.message : "No se ha podido recoger.");
      }
    });
  }

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-[22px] font-semibold tracking-[-0.01em]">Pase de niveles</h2>
          <p className="mt-1 text-[15px] text-[#444746]">Un premio en cada nivel. Cada 10, un marco nuevo para tu foto y sobres dorados.</p>
        </div>
        <div className="flex items-center gap-2">
          {ready > 0 && !admin && (
            <button
              type="button"
              disabled={pending}
              onClick={() => claim("todos")}
              className="rounded-full bg-[#0b57d0] px-5 py-2.5 text-[15px] font-medium text-white transition hover:bg-[#0842a0] disabled:opacity-60"
            >
              {pending ? "Recogiendo…" : ready === 1 ? "Recoger mi premio" : `Recoger ${ready} premios`}
            </button>
          )}
          {([-1, 1] as const).map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => slide(d)}
              aria-label={d < 0 ? "Niveles anteriores" : "Niveles siguientes"}
              className="grid h-10 w-10 place-items-center rounded-full border border-[#c4c7c5] text-[20px] leading-none text-[#444746] transition hover:border-[#1f1f1f] hover:text-[#1f1f1f]"
              style={{ background: "#fff" }}
            >
              {d < 0 ? "‹" : "›"}
            </button>
          ))}
        </div>
      </div>

      {got && (
        <div className="rounded-[16px] px-5 py-4 text-[#0d652d]" style={{ background: "#e6f4ea" }}>
          <p className="text-[15px] font-semibold">Recogido</p>
          <ul className="mt-1 space-y-0.5 text-[15px]">
            {got.map((g) => (
              <li key={g}>
                <CoinText text={g} />
              </li>
            ))}
          </ul>
          <p className="mt-1 text-[14px] opacity-80">Los sobres te esperan en Mis personajes.</p>
        </div>
      )}
      {error && <p className="text-[15px] text-[#b3261e]">{error}</p>}

      <ol ref={track} className="-mx-5 flex snap-x overflow-x-auto px-5 pb-3 [scrollbar-width:thin]">
        {levels.map((l) => {
          const big = l.level % 10 === 0;
          const reached = l.state !== "cerrado";
          const next = l.level === current + 1;
          const done = l.state === "recogido";
          return (
            <li key={l.level} data-level={l.level} className="flex w-[150px] shrink-0 snap-start flex-col items-center">
              {/* El premio */}
              <div
                className={`relative mx-1.5 flex h-[170px] w-[138px] flex-col items-center justify-center gap-3 rounded-[18px] px-3 text-center ${
                  l.state === "listo" ? "border-2 border-[#0b57d0]" : big ? "border-[1.5px] border-[#1f1f1f]" : "border border-[#dde3ea]"
                }`}
                style={{ background: done ? "#f0f4f9" : l.state === "listo" ? "#eef3fe" : "#fff" }}
              >
                {big && <span className="absolute left-3 top-2.5 text-[11px] font-semibold uppercase tracking-[.08em] text-[#444746]">Especial</span>}
                {done && <span className="absolute right-2.5 top-2 text-[14px] font-semibold text-[#0b57d0]">✓</span>}
                <span className={`grid h-12 place-items-center text-[36px] leading-none ${done ? "opacity-40" : ""}`}>
                  {l.prize.emoji === "🪙" ? <Coin size={40} /> : l.prize.emoji}
                </span>
                <p className={`text-[13px] leading-snug ${done ? "text-[#747775]" : "text-[#1f1f1f]"}`}>{l.prize.label}</p>
              </div>

              {/* La barra y el número del nivel */}
              <div className="relative mt-4 flex h-8 w-full items-center justify-center">
                <span className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2" style={{ background: reached ? "#0b57d0" : "#e1e3e1" }} />
                <span
                  className={`relative grid h-8 min-w-8 place-items-center rounded-full px-2 text-[13px] font-semibold tabular-nums ${
                    reached ? "bg-[#0b57d0] text-white" : next ? "border-2 border-[#0b57d0] text-[#0b57d0]" : "border border-[#c4c7c5] text-[#444746]"
                  }`}
                  style={reached ? undefined : { background: "#fff" }}
                >
                  {two(l.level)}
                </span>
              </div>

              {/* Lo que puedes hacer */}
              <div className="mt-3 flex h-9 items-center">
                {l.state === "listo" && !admin ? (
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => claim(l.level)}
                    className="rounded-full bg-[#0b57d0] px-4 py-1.5 text-[13px] font-medium text-white transition hover:bg-[#0842a0] disabled:opacity-60"
                  >
                    Recoger
                  </button>
                ) : done ? (
                  <span className="text-[13px] text-[#747775]">Recogido</span>
                ) : next ? (
                  <span className="text-[13px] font-medium text-[#0b57d0]">El siguiente</span>
                ) : null}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
