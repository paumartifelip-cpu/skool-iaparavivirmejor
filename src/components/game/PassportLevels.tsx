"use client";

import Bola, { type BolaName } from "@/components/ui/Bola";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { claimLevel } from "@/lib/core/client-actions";
import { fireworks, sounds } from "@/lib/core/fx";
import type { LevelPrize } from "@/lib/game/vm-rules";
import EmojiText from "@/components/ui/EmojiText";

type L = { level: number; prize: LevelPrize; state: "recogido" | "listo" | "cerrado" };

/** Color de fondo de cada tipo de premio (como las fichas de una consola). Los de cada 10, en negro con oro. */
const LOOK: Record<string, { bg: string }> = {
  "🪙": { bg: "#fff1c7" },
  "💰": { bg: "#ffe0c2" },
  "🎁": { bg: "#dce8ff" },
  "🛡️": { bg: "#d6f5e0" },
};
/** Cada premio con su objeto (sin la bola de pelo). Los especiales (marco, corona) siguen con su dibujo. */
const PRIZE_BOLA: Record<string, BolaName | undefined> = { "🪙": "o-monedas", "💰": "o-cofre", "🎁": "o-sobre", "✨": "o-sobre-oro", "🛡️": "o-escudo", "🖼️": "o-sobre-oro", "👑": "o-trofeo" };
const SPECIAL = { bg: "radial-gradient(circle at 50% 60%, #3a3420, #15171c 70%)" };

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

  const waiting = levels.filter((l) => l.state === "listo");
  const first = waiting[0];
  return (
    <section className="space-y-5 max-sm:min-w-0 max-sm:space-y-2">
      {/* Móvil: si hay premios por recoger, un aviso grande que se entiende solo (Pau, 17-12-2026: «no se entiende
          que tienes que recogerlo»). El premio, qué es y un botón grande. */}
      {first && !admin && !got && (
        <div className="mb-4 rounded-[24px] p-4 sm:hidden" style={{ background: "#e8f0fe", boxShadow: "inset 0 0 0 2px #0b57d0" }}>
          <div className="flex items-center gap-3">
            <Bola name={PRIZE_BOLA[first.prize.emoji] ?? "o-sobre"} size={64} className="shrink-0" />
            <div className="min-w-0">
              <p className="text-[19px] font-bold leading-tight text-[#0b57d0]">{ready === 1 ? "¡Tienes un premio!" : `¡Tienes ${ready} premios!`}</p>
              <p className="mt-1 text-[16px] leading-snug text-[#1f1f1f]">
                {ready === 1 ? `Has llegado al nivel ${first.level}: ${first.prize.label}.` : `Has subido de nivel y te esperan ${ready} premios.`} Tócalo para quedártelo.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={pending}
            onClick={() => claim("todos")}
            className="mt-3 flex min-h-[52px] w-full items-center justify-center rounded-full bg-[#0b57d0] text-[18px] font-bold text-white disabled:opacity-60"
          >
            {pending ? "Recogiendo…" : ready === 1 ? "Recoger mi premio" : `Recoger los ${ready} premios`}
          </button>
        </div>
      )}
      <div className="flex flex-wrap items-end justify-between gap-4 max-sm:gap-2.5">
        <div className="max-sm:self-center">
          <h2 className="max-sm:!text-[17px] max-sm:!font-normal max-sm:tracking-normal text-[30px] font-black tracking-[-0.03em]">Pase de niveles</h2>
          <p className="mt-1 text-[15px] text-[#444746] max-sm:hidden">Un premio en cada nivel. Cada 10, un marco nuevo para tu foto y sobres dorados.</p>
        </div>
        <div className="flex items-center gap-2 max-sm:hidden">
          {ready > 0 && !admin && (
            <button
              // En el móvil ya está el aviso grande de arriba
              type="button"
              disabled={pending}
              onClick={() => claim("todos")}
              className="max-sm:hidden rounded-full bg-[#0b57d0] px-5 py-2.5 text-[15px] font-medium text-white transition hover:bg-[#0842a0] disabled:opacity-60"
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
              className="max-sm:hidden grid h-10 w-10 place-items-center rounded-full border border-[#c4c7c5] text-[20px] leading-none text-[#444746] transition hover:border-[#1f1f1f] hover:text-[#1f1f1f]"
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
                <EmojiText text={g} size={20} />
              </li>
            ))}
          </ul>
          <p className="mt-1 text-[14px] opacity-80">Los sobres te esperan en Mis personajes.</p>
        </div>
      )}
      {error && <p className="text-[15px] text-[#b3261e]">{error}</p>}

      <ol ref={track} className="max-sm:-mx-4 max-sm:gap-3 max-sm:px-4 max-sm:pt-2 -mx-5 flex gap-4 overflow-x-auto px-5 pb-4 pt-5 [scrollbar-width:thin]">
        {levels.map((l) => {
          const big = l.level % 10 === 0;
          const reached = l.state !== "cerrado";
          const next = l.level === current + 1;
          const done = l.state === "recogido";
          const look = big ? SPECIAL : (LOOK[l.prize.emoji] ?? LOOK["🎁"]);
          return (
            <li key={l.level} data-level={l.level} className="max-sm:w-[150px] relative flex w-[176px] shrink-0 flex-col items-center">
              {/* El premio, como una ficha de consola (se ilumina y crece al pasar por encima) */}
              <div
                tabIndex={0}
                className={`ps-sel relative w-full overflow-hidden rounded-[22px] ${l.state === "listo" ? "ring-[3px] ring-[#0b57d0]" : "ring-1 ring-black/10"}`}
                style={{ background: big ? "#15171c" : "#fff" }}
              >
                <div className="max-sm:h-[96px] relative grid h-[128px] place-items-center" style={{ background: look.bg }}>
                  {big && <span className="absolute left-3 top-3 rounded-full bg-[#ffcd2e] px-2 py-0.5 text-[11px] font-black uppercase tracking-[.08em] text-[#15171c] max-sm:left-2 max-sm:top-2">Especial</span>}
                  <span className={`text-[60px] leading-none ${done ? "opacity-35" : "drop-shadow-[0_8px_14px_rgba(0,0,0,.18)]"}`}>
                    {PRIZE_BOLA[l.prize.emoji] ? <Bola name={PRIZE_BOLA[l.prize.emoji]!} size={96} className="max-sm:!h-[76px] max-sm:!w-[76px]" /> : <Bola name="o-sobre" size={96} className="max-sm:!h-[76px] max-sm:!w-[76px]" />}
                  </span>
                  {done && <span className="absolute inset-x-0 bottom-3 mx-auto w-fit rounded-full bg-[#1f1f1f] px-3 py-1 text-[12px] font-bold text-white">✓ Recogido</span>}
                  {l.state === "listo" && <span className="absolute right-3 top-3 h-3 w-3 animate-pulse rounded-full bg-[#0b57d0] max-sm:hidden" />}
                  {l.state === "listo" && !admin && <span className="absolute inset-x-0 top-2 mx-auto w-fit rounded-full bg-[#0b57d0] px-3 py-1 text-[13px] font-bold text-white sm:hidden">Por recoger</span>}
                </div>
                <p className={`max-sm:h-[76px] max-sm:px-2 max-sm:!text-[17px] flex h-[62px] items-center justify-center px-3 text-center text-[14px] font-bold leading-snug ${big ? "text-white" : done ? "text-[#747775]" : "text-[#1f1f1f]"}`}>
                  {l.prize.label}
                </p>
              </div>

              {/* La barra y el número del nivel */}
              <div className="max-sm:mt-3 relative mt-5 flex h-9 w-[calc(100%+16px)] items-center justify-center">
                <span className="absolute inset-x-0 top-1/2 h-2 -translate-y-1/2" style={{ background: reached ? "#0b57d0" : "#e1e3e1" }} />
                <span
                  className={`relative grid h-9 min-w-9 place-items-center rounded-full px-2 text-[14px] font-black tabular-nums ${
                    reached ? "bg-[#0b57d0] text-white" : next ? "border-[3px] border-[#0b57d0] text-[#0b57d0]" : "border-2 border-[#c4c7c5] text-[#444746]"
                  }`}
                  style={reached ? undefined : { background: "#fff" }}
                >
                  {l.level}
                </span>
              </div>

              {/* Lo que puedes hacer */}
              <div className="mt-3 flex h-10 items-center max-sm:mt-2 max-sm:h-12">
                {l.state === "listo" && !admin ? (
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => claim(l.level)}
                    className="max-sm:min-h-12 rounded-full bg-[#0b57d0] px-5 py-2 text-[14px] font-bold text-white transition hover:scale-105 hover:bg-[#0842a0] disabled:opacity-60"
                  >
                    Recoger
                  </button>
                ) : next ? (
                  <span className="text-[13px] font-bold uppercase tracking-[.06em] text-[#0b57d0] max-sm:normal-case max-sm:tracking-normal">El siguiente</span>
                ) : null}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
