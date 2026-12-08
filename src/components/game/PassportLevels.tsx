"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { claimLevel } from "@/lib/core/client-actions";
import { fireworks, sounds } from "@/lib/core/fx";
import type { LevelPrize } from "@/lib/game/vm-rules";
import CoinText from "@/components/rewards/coins/CoinText";

type L = { level: number; prize: LevelPrize; state: "recogido" | "listo" | "cerrado" };

const two = (n: number) => String(n).padStart(2, "0");

/**
 * Los 99 sellos del pasaporte (del 02 al 100), como las páginas de un pasaporte de verdad:
 * los recogidos, sellados; los listos, brillando con su botón; los que vienen, con su premio a la vista (para dar ganas).
 */
export default function PassportLevels({ levels, current, ready, admin }: { levels: L[]; current: number; ready: number; admin: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [got, setGot] = useState<string[] | null>(null);
  const [error, setError] = useState("");
  const here = useRef<HTMLLIElement | null>(null);

  // Al entrar, el pasaporte se abre por tu nivel
  useEffect(() => {
    // Solo en vertical: scrollIntoView también movía la página de lado y dejaba ver una franja clara a la derecha
    const el = here.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    window.scrollTo({ top: window.scrollY + r.top - (window.innerHeight - r.height) / 2, left: 0, behavior: "smooth" });
  }, []);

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
          <h2 className="text-[26px] font-bold tracking-[-0.02em]">Los premios de cada nivel</h2>
          <p className="mt-1 text-[15px] text-white/60">Cada nivel trae uno distinto. Cada 10, un marco nuevo para tu foto y sobres dorados.</p>
        </div>
        {ready > 0 && !admin && (
          <button
            type="button"
            disabled={pending}
            onClick={() => claim("todos")}
            className="rounded-full bg-[#30d158] px-6 py-3 text-[16px] font-semibold text-[#04210f] shadow-[0_0_30px_rgba(48,209,88,.45)] transition hover:scale-[1.03] disabled:opacity-60"
          >
            {pending ? "Recogiendo…" : ready === 1 ? "Recoger mi premio" : `Recoger mis ${ready} premios`}
          </button>
        )}
      </div>

      {got && (
        <div className="rounded-[22px] bg-[linear-gradient(135deg,rgba(48,209,88,.25),rgba(10,132,255,.2))] p-5 ring-1 ring-[#30d158]/50">
          <p className="text-[13px] font-semibold uppercase tracking-[.2em] text-white/70">¡Recogido!</p>
          <ul className="mt-2 space-y-1 text-[16px]">
            {got.map((g) => (
              <li key={g}>
                <CoinText text={g} />
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[14px] text-white/60">Los sobres te esperan en Mis personajes.</p>
        </div>
      )}
      {error && <p className="text-[15px] text-[#ff8a80]">{error}</p>}

      <ol className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
        {levels.map((l) => {
          const big = l.level % 10 === 0;
          const next = l.level === current + 1;
          return (
            <li
              key={l.level}
              ref={next || (l.level === current && current === 100) ? here : undefined}
              className={`relative flex flex-col justify-between rounded-[20px] p-4 ring-1 transition ${
                l.state === "listo"
                  ? "bg-[linear-gradient(160deg,rgba(48,209,88,.28),rgba(10,132,255,.18))] ring-[#30d158]/60 shadow-[0_0_30px_-8px_rgba(48,209,88,.6)]"
                  : l.state === "recogido"
                    ? "bg-white/[.03] ring-white/10"
                    : next
                      ? "bg-white/[.07] ring-white/40"
                      : big
                        ? "bg-[linear-gradient(160deg,rgba(255,214,10,.14),rgba(191,90,242,.10))] ring-[#ffd60a]/30"
                        : "bg-white/[.05] ring-white/10"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <span className={`font-black tabular-nums leading-none tracking-[-0.04em] ${big ? "text-[34px]" : "text-[28px]"} ${l.state === "recogido" ? "text-white/30" : ""}`}>
                  {two(l.level)}
                </span>
                <span className={`text-[28px] leading-none ${l.state === "recogido" ? (l.prize.emoji === "🪙" ? "opacity-40" : "opacity-40 grayscale") : ""}`}>
                  <CoinText text={l.prize.emoji} />
                </span>
              </div>
              <p className={`mt-3 min-h-[38px] text-[13.5px] leading-snug ${l.state === "recogido" ? "text-white/35" : "text-white/80"}`}>{l.prize.label}</p>
              {l.state === "listo" && !admin ? (
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => claim(l.level)}
                  className="mt-3 rounded-full bg-white py-2 text-[14px] font-semibold text-[#0b1020] transition hover:scale-[1.03] disabled:opacity-60"
                >
                  Recoger
                </button>
              ) : l.state === "recogido" ? (
                <span className="mt-3 text-[13px] font-semibold text-[#30d158]/80">✓ Sellado</span>
              ) : next ? (
                <span className="mt-3 text-[13px] font-semibold text-white/70">⬆️ El siguiente</span>
              ) : (
                <span className="mt-3 text-[13px] text-white/35">🔒 Nivel {two(l.level)}</span>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
