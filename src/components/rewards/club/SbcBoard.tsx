"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import Coin from "@/components/rewards/coins/Coin";
import { PackOpening } from "@/components/rewards/coins/PackShop";
import type { PackDrop } from "@/lib/rewards/card-power";
import { DESIGNS } from "@/lib/rewards/card-designs";
import { submitSbc } from "@/lib/core/client-actions";
import { sounds } from "@/lib/core/fx";
import { fitsSbc, sbcChecks, type Sbc } from "@/lib/rewards/sbc-rules";
import Walkout from "@/components/rewards/club/Walkout";

export type Copy = {
  card_id: string;
  name: string;
  image: string | null;
  focus: number;
  rarity: string;
  family: string;
  copies: number;
};

const RARITY_COLOR: Record<string, string> = { comun: "#c9ced6", plata: "#e4ecf7", oro: "#ffc928" };
const PACK_INFO = {
  normal: { id: "normal", name: "Sobre normal", emoji: "🎴", price: 0, cards: 3, odds: {} },
  grande: { id: "grande", name: "Sobre grande", emoji: "🎁", price: 0, cards: 8, odds: {} },
};

/** Puzles: eliges uno, pones las copias que te sobran y te llevas el premio. */
export default function SbcBoard({ sbcs, done, copies }: { sbcs: Sbc[]; done: string[]; copies: Copy[] }) {
  const router = useRouter();
  const [on, setOn] = useState<string | null>(null);
  const [picks, setPicks] = useState<Record<string, number>>({});
  const [pending, start] = useTransition();
  const [result, setResult] = useState<{ sbc: Sbc; coins: number; drops: PackDrop[] } | null>(null);
  const sbc = sbcs.find((s) => s.id === on) ?? null;
  const totalCopies = copies.reduce((a, c) => a + c.copies, 0);

  const eligible = useMemo(() => (sbc ? copies.filter((c) => fitsSbc(sbc, c.rarity)) : []), [sbc, copies]);
  const list = eligible.map((c) => ({ card_id: c.card_id, rarity: c.rarity, family: c.family, n: picks[c.card_id] ?? 0 }));
  const checks = sbc ? sbcChecks(sbc, list) : [];
  const ready = checks.length > 0 && checks.every((c) => c.ok);
  const total = list.reduce((a, p) => a + p.n, 0);

  function choose(id: string) {
    sounds.pop();
    setOn(id === on ? null : id);
    setPicks({});
  }

  function add(c: Copy, d: number) {
    if (!sbc) return;
    const cur = picks[c.card_id] ?? 0;
    const next = Math.max(0, Math.min(c.copies, cur + d));
    if (d > 0 && total >= sbc.copies) return;
    if (next === cur) return;
    sounds.pop();
    setPicks({ ...picks, [c.card_id]: next });
  }

  /** Rellena solo: una copia de cada cromo por turnos (así salen más familias y cromos distintos). */
  function autofill() {
    if (!sbc) return;
    const out: Record<string, number> = {};
    const order = [...eligible].sort((a, b) => b.copies - a.copies);
    let n = 0;
    let moved = true;
    while (n < sbc.copies && moved) {
      moved = false;
      const usedFam = new Set<string>();
      // Primero un cromo de cada familia, luego el resto
      for (const pass of [0, 1]) {
        for (const c of order) {
          if (n >= sbc.copies) break;
          if ((out[c.card_id] ?? 0) >= c.copies) continue;
          if (pass === 0 && usedFam.has(c.family)) continue;
          usedFam.add(c.family);
          out[c.card_id] = (out[c.card_id] ?? 0) + 1;
          n++;
          moved = true;
        }
      }
    }
    sounds.shimmer();
    setPicks(out);
  }

  function send() {
    if (!sbc) return;
    start(async () => {
      try {
        const r = await submitSbc(sbc.id, Object.fromEntries(Object.entries(picks).filter(([, n]) => n > 0)));
        setResult({ sbc, coins: r.coins, drops: r.drops });
        setOn(null);
        setPicks({});
      } catch (e) {
        alert((e as Error).message);
      }
    });
  }

  function close() {
    setResult(null);
    router.refresh();
  }

  return (
    <section className="space-y-6">
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="text-[22px] font-bold tracking-[-0.01em]">Puzles</h2>
        <p className="text-[14px] text-white/55">Tienes {totalCopies} copias repetidas</p>
      </div>
      <div className="-mx-5 overflow-x-auto px-5 pb-6 pt-3 [scrollbar-width:none]">
        <div className="flex w-max gap-5">
          {sbcs.map((s) => {
            const isDone = done.includes(s.id);
            return (
              <button
                key={s.id}
                onClick={() => !isDone && choose(s.id)}
                onMouseEnter={() => sounds.pop()}
                data-on={on === s.id}
                disabled={isDone}
                className="game-tile relative h-[230px] w-[190px] shrink-0 overflow-hidden rounded-[22px] text-left disabled:opacity-50"
                style={{ background: s.bg }}
              >
                <span className="absolute inset-x-0 top-[16%] text-center text-[64px] drop-shadow-[0_10px_30px_rgba(0,0,0,.45)]">{s.emoji}</span>
                <span className="absolute inset-0 bg-[linear-gradient(180deg,transparent_40%,rgba(0,0,0,.8))]" />
                <span className="absolute inset-x-0 bottom-0 p-4">
                  <b className="block text-[17px] leading-tight">{s.name}</b>
                  <span className="mt-0.5 block text-[13px] text-white/75">{isDone ? (s.repeat === "week" ? "Hecho · vuelve el lunes" : "Hecho") : `Premio: ${s.reward.label}`}</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {sbc && (
        <div key={sbc.id} className="cr-rise grid gap-6 rounded-[26px] bg-white/[.06] p-6 ring-1 ring-white/10 lg:grid-cols-[300px_1fr]">
          <div>
            <p className="text-[13px] font-semibold uppercase tracking-[.2em] text-[#5eb0ff]">{sbc.repeat === "week" ? "Cada semana" : "Una sola vez"}</p>
            <h3 className="mt-1 text-[26px] font-bold tracking-[-0.02em]">
              {sbc.emoji} {sbc.name}
            </h3>
            <p className="mt-1 text-[15px] text-white/75">{sbc.text}</p>
            <ul className="mt-4 space-y-2">
              {checks.map((c) => (
                <li key={c.text} className={`flex items-center gap-2 text-[15px] ${c.ok ? "text-[#69db7c]" : "text-white/70"}`}>
                  <span className={`grid h-5 w-5 place-items-center rounded-full text-[11px] ${c.ok ? "bg-[#34c759] text-white" : "bg-white/15"}`}>{c.ok ? "✓" : ""}</span>
                  {c.text}
                </li>
              ))}
            </ul>
            <p className="mt-4 text-[15px]">
              Premio: <b>{sbc.reward.label}</b>
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <button onClick={send} disabled={!ready || pending} className="game-cta rounded-full px-6 py-2.5 text-[15px] font-semibold disabled:opacity-40">
                {pending ? "Entregando…" : "Entregar"}
              </button>
              <button onClick={autofill} disabled={eligible.length === 0} className="rounded-full bg-white/10 px-5 py-2.5 text-[15px] font-semibold hover:bg-white/20 disabled:opacity-40">
                Rellenar solo
              </button>
            </div>
          </div>
          <div>
            {eligible.length === 0 ? (
              <p className="rounded-2xl bg-white/[.04] p-6 text-center text-[15px] text-white/65">
                Aún no tienes copias que valgan para este reto. Las copias salen de los sobres de la tienda, del pase de temporada y de las recompensas de la semana.
              </p>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
                {eligible.map((c) => {
                  const n = picks[c.card_id] ?? 0;
                  return (
                    <div key={c.card_id} className={`overflow-hidden rounded-2xl bg-white/[.05] ring-1 transition ${n ? "ring-2 ring-white" : "ring-white/10"}`}>
                      <div className="relative aspect-[4/3]">
                        {c.image && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img loading="lazy" decoding="async" src={c.image} alt="" className="absolute inset-0 h-full w-full object-cover" style={{ objectPosition: `${c.focus}% 35%` }} />
                        )}
                        <span className="absolute left-2 top-2 rounded-full bg-black/60 px-2 py-0.5 text-[11px] font-bold" style={{ color: RARITY_COLOR[c.rarity] }}>
                          {c.rarity === "comun" ? "Normal" : c.rarity === "plata" ? "Plata" : "Oro"}
                        </span>
                        {n > 0 && <span className="absolute right-2 top-2 grid h-7 min-w-7 place-items-center rounded-full px-2 text-[13px] font-black" style={{ background: "#fff", color: "#070a17" }}>{n}</span>}
                      </div>
                      <div className="p-2.5">
                        <p className="truncate text-[13px] font-semibold">{c.name}</p>
                        <p className="truncate text-[11px] text-white/50">{c.family}</p>
                        <div className="mt-2 flex items-center justify-between">
                          <button onClick={() => add(c, -1)} disabled={!n} className="grid h-8 w-8 place-items-center rounded-full bg-white/10 text-[18px] hover:bg-white/20 disabled:opacity-30" aria-label="Quitar una copia">
                            −
                          </button>
                          <span className="text-[13px] tabular-nums text-white/70">
                            {n}/{c.copies}
                          </span>
                          <button onClick={() => add(c, 1)} disabled={n >= c.copies || total >= sbc.copies} className="grid h-8 w-8 place-items-center rounded-full bg-white/10 text-[18px] hover:bg-white/20 disabled:opacity-30" aria-label="Poner una copia">
                            +
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {result && result.sbc.reward.kind === "pack" && result.drops.length > 0 && (
        <PackOpening pack={PACK_INFO[result.sbc.reward.pack]} drops={result.drops} onClose={close} />
      )}
      {result && result.sbc.reward.kind !== "pack" && (
        <Walkout
          color={result.sbc.reward.kind === "design" ? DESIGNS.coleccionista.glow : "#ffc928"}
          clues={[
            { small: "Reto completado", big: result.sbc.name },
            { small: "Tu premio", big: result.sbc.reward.label },
          ]}
          onDone={close}
        >
          {result.sbc.reward.kind === "coins" ? (
            <p className="text-[72px] font-black text-[#ffd76a]">
              +{result.coins} <Coin size={60} />
            </p>
          ) : (
            <div className="grid h-[300px] w-[214px] place-items-center rounded-[22px] text-center text-[22px] font-black" style={{ background: DESIGNS.coleccionista.bg }}>
              Carta
              <br />
              Coleccionista
            </div>
          )}
        </Walkout>
      )}
    </section>
  );
}
