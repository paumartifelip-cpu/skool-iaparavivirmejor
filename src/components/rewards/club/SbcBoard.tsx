"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import Coin from "@/components/rewards/coins/Coin";
import Bola from "@/components/ui/Bola";
import { submitSbc } from "@/lib/core/client-actions";
import { sounds } from "@/lib/core/fx";
import { fitsSbc, sbcChecks, type Sbc } from "@/lib/rewards/sbc-rules";
import Walkout from "@/components/rewards/club/Walkout";

/** El icono de cada puzle: el objeto de lo que da (sobre dorado, sobre o un montón de cartas si da monedas). */
const sbcIcon = (s: Sbc) => (s.reward.gold ? "o-sobre-oro" : s.reward.silver || s.reward.packs ? "o-sobre" : "o-lote") as "o-sobre-oro" | "o-sobre" | "o-lote";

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

/** Puzles: eliges uno, pones las copias repetidas de tus personajes del juego y te llevas monedas o sobres. */
export default function SbcBoard({ sbcs, done, copies }: { sbcs: Sbc[]; done: string[]; copies: Copy[] }) {
  const router = useRouter();
  const [on, setOn] = useState<string | null>(null);
  const [picks, setPicks] = useState<Record<string, number>>({});
  const [pending, start] = useTransition();
  const [result, setResult] = useState<{ sbc: Sbc; coins: number; packs: number; gold: number; silver: number } | null>(null);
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
    // En el móvil el puzle ocupa el sitio de la lista: se empieza a leer desde arriba
    if (window.matchMedia("(max-width: 639px)").matches) window.scrollTo(0, 0);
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
        setResult({ sbc, coins: r.coins, packs: r.packs, gold: r.gold, silver: r.silver });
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
    <section className="space-y-6 max-sm:space-y-4">
      {/* Móvil: los puzles en una lista; al elegir uno, la lista deja sitio a ese puzle */}
      {!sbc && (
        <div className="space-y-2.5 sm:hidden">
          <p className="text-[17px] text-[#3f4756]">
            Tienes <b className="text-[#111827]">{totalCopies === 1 ? "1 personaje repetido" : `${totalCopies} personajes repetidos`}</b>.{totalCopies === 0 ? " Salen al abrir sobres." : ""}
          </p>
          {totalCopies === 0 && (
            <Link href="/juego/tienda" className="flex min-h-12 items-center justify-center rounded-full bg-[#0a84ff] px-5 text-[17px] font-semibold text-white">
              Ir a por sobres
            </Link>
          )}
          <div className="divide-y divide-black/[.08] pt-2">
          {sbcs.map((s) => {
            const isDone = done.includes(s.id);
            return (
              <button key={s.id} type="button" disabled={isDone} onClick={() => choose(s.id)} className="flex min-h-[76px] w-full items-center gap-4 py-3 text-left disabled:opacity-60">
                <Bola name={sbcIcon(s)} size={48} />
                <span className="min-w-0 flex-1">
                  <span className="block text-[17px] leading-tight text-[#111827]">{s.name}</span>
                  <span className="mt-0.5 block text-[14px] leading-snug text-[#6b7280]">{isDone ? (s.repeat === "week" ? "Hecho · vuelve el lunes" : "Hecho") : `Ganas ${s.reward.label}`}</span>
                </span>
                <span className="shrink-0 text-[22px] text-[#9ca3af]" aria-hidden>
                  {isDone ? "✓" : "›"}
                </span>
              </button>
            );
          })}
          </div>
        </div>
      )}
      <div className="max-sm:hidden flex items-baseline justify-between gap-4">
        <h2 className="text-[20px] font-bold tracking-[-0.02em] text-[#111827]">Elige un puzle</h2>
        <p className="text-[14px] font-medium text-[#6b7280]">Tienes {totalCopies} copias repetidas</p>
      </div>
      <div className="max-sm:hidden -mx-5 overflow-x-auto px-5 pb-6 pt-3 [scrollbar-width:none]">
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
                className="game-tile relative h-[230px] w-[190px] shrink-0 overflow-hidden rounded-[22px] text-left text-white shadow-[0_14px_34px_-14px_rgba(15,23,42,.3)] disabled:opacity-50"
                style={{ background: s.bg }}
              >
                <span className="absolute inset-x-0 top-[12%] flex justify-center drop-shadow-[0_10px_30px_rgba(0,0,0,.35)]"><Bola name={sbcIcon(s)} size={96} /></span>
                <span className="absolute inset-0 bg-[linear-gradient(180deg,transparent_40%,rgba(0,0,0,.78))]" />
                <span className="absolute inset-x-0 bottom-0 p-4">
                  <b className="block text-[17px] leading-tight text-white">{s.name}</b>
                  <span className="mt-0.5 block text-[13px] text-white/80">{isDone ? (s.repeat === "week" ? "Hecho · vuelve el lunes" : "Hecho") : `Premio: ${s.reward.label}`}</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {sbc && (
        <button type="button" onClick={() => choose(sbc.id)} className="flex min-h-12 items-center gap-2 text-[17px] font-semibold text-[#0a84ff] sm:hidden">
          <span aria-hidden>‹</span> Ver los otros puzles
        </button>
      )}
      {sbc && (
        <div key={sbc.id} className="cr-rise grid gap-6 rounded-[26px] bg-white p-6 max-sm:gap-4 max-sm:p-4 shadow-[0_12px_32px_-16px_rgba(15,23,42,.12)] ring-1 ring-black/[.07] lg:grid-cols-[300px_1fr]">
          <div>
            <p className="text-[12px] font-bold uppercase tracking-[.2em] text-[#0a84ff] max-sm:hidden">{sbc.repeat === "week" ? "Cada semana" : sbc.repeat === "always" ? "Cuantas veces quieras" : "Una sola vez"}</p>
            <h3 className="mt-1 text-[26px] font-bold tracking-[-0.02em] text-[#111827] max-sm:!text-[20px] max-sm:font-medium">
              {sbc.name}
            </h3>
            <p className="mt-1 text-[15px] text-[#3f4756] max-sm:hidden">{sbc.text}</p>
            <ul className="mt-4 space-y-2">
              {checks.map((c) => (
                <li key={c.text} className={`flex items-center gap-2 text-[15px] ${c.ok ? "font-medium text-[#16a34a]" : "text-[#3f4756]"}`}>
                  <span className={`grid h-5 w-5 place-items-center rounded-full text-[11px] ${c.ok ? "bg-[#16a34a] text-white" : "bg-black/[.08] text-[#6b7280]"}`}>{c.ok ? "✓" : ""}</span>
                  {c.text}
                </li>
              ))}
            </ul>
            <p className="mt-4 text-[15px] text-[#111827]">
              Premio: <b>{sbc.reward.label}</b>
            </p>
            <div className={`mt-5 flex flex-wrap gap-2 max-sm:mt-4 max-sm:flex-nowrap ${ready ? "max-sm:flex-col" : "max-sm:flex-col-reverse"}`}>
              <button onClick={send} disabled={!ready || pending} className="max-sm:min-h-12 max-sm:!text-[17px] max-sm:bg-[#0a84ff] ps-sel rounded-full bg-[#111827] px-6 py-2.5 text-[15px] font-semibold text-white disabled:opacity-40">
                {pending ? "Entregando…" : "Entregar"}
              </button>
              <button onClick={autofill} disabled={eligible.length === 0} className="max-sm:min-h-12 max-sm:!text-[17px] rounded-full bg-[#eef2f8] px-5 py-2.5 text-[15px] font-semibold text-[#111827] hover:bg-[#e2e8f2] disabled:opacity-40">
                Rellenar solo
              </button>
            </div>
          </div>
          <div>
            {eligible.length === 0 ? (
              <p className="rounded-2xl bg-[#f4f7fc] p-6 text-center text-[15px] text-[#6b7280] ring-1 ring-black/[.05] max-sm:p-4">
                <span className="sm:hidden">Aún no tienes repetidas que valgan. Salen al abrir sobres.</span>
                <span className="max-sm:hidden">
                Aún no tienes copias que valgan para este puzle. Las copias salen de los sobres: de la tienda, del huevo misterioso, de tus victorias y de tu pasaporte.
                </span>
              </p>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
                {eligible.map((c) => {
                  const n = picks[c.card_id] ?? 0;
                  return (
                    <div key={c.card_id} className={`overflow-hidden rounded-2xl bg-[#f8fafd] ring-1 transition ${n ? "ring-2 ring-[#0a84ff]" : "ring-black/[.08]"}`}>
                      <div className="relative aspect-[4/3]">
                        {c.image && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img loading="lazy" decoding="async" src={c.image} alt="" className="absolute inset-0 h-full w-full object-cover" style={{ objectPosition: `${c.focus}% 35%` }} />
                        )}
                        <span className="absolute left-2 top-2 rounded-full bg-black/65 px-2 py-0.5 text-[11px] font-bold" style={{ color: RARITY_COLOR[c.rarity] }}>
                          {c.rarity === "comun" ? "Normal" : c.rarity === "plata" ? "Plata" : "Oro"}
                        </span>
                        {n > 0 && <span className="absolute right-2 top-2 grid h-7 min-w-7 place-items-center rounded-full bg-[#0a84ff] px-2 text-[13px] font-black text-white">{n}</span>}
                      </div>
                      <div className="p-2.5">
                        <p className="truncate text-[13px] font-semibold text-[#111827]">{c.name}</p>
                        <p className="truncate text-[11px] text-[#6b7280] max-sm:hidden">{c.family}</p>
                        <div className="mt-2 flex items-center justify-between">
                          <button onClick={() => add(c, -1)} disabled={!n} className="max-sm:h-12 max-sm:w-12 grid h-8 w-8 place-items-center rounded-full bg-black/[.06] text-[18px] text-[#111827] hover:bg-black/[.12] disabled:opacity-30" aria-label="Quitar una copia">
                            −
                          </button>
                          <span className="text-[13px] tabular-nums text-[#3f4756]">
                            {n}/{c.copies}
                          </span>
                          <button onClick={() => add(c, 1)} disabled={n >= c.copies || total >= sbc.copies} className="max-sm:h-12 max-sm:w-12 grid h-8 w-8 place-items-center rounded-full bg-black/[.06] text-[18px] text-[#111827] hover:bg-black/[.12] disabled:opacity-30" aria-label="Poner una copia">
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

      {result && (
        <Walkout
          color="#ffc928"
          clues={[
            { small: "Puzle completado", big: result.sbc.name },
            { small: "Tu premio", big: result.sbc.reward.label },
          ]}
          onDone={close}
        >
          <div className="space-y-4 text-center">
            {result.coins > 0 && (
              <p className="text-[64px] font-black text-[#ffd76a]">
                +{result.coins} <Coin size={52} />
              </p>
            )}
            {(result.packs > 0 || result.gold > 0 || result.silver > 0) && (
              <div className="space-y-2">
                <p className="flex items-center justify-center gap-2 text-[36px] font-black text-white">
                  <Bola name={result.gold > 0 ? "o-sobre-oro" : "o-sobre"} size={48} />
                  {result.gold > 0 ? `${result.gold} sobre dorado` : result.silver > 0 ? `${result.silver} sobre plateado` : `${result.packs} ${result.packs === 1 ? "sobre" : "sobres"}`}
                </p>
                <Link
                  href="/juego/tienda"
                  onClick={close}
                  className="max-sm:!text-[17px] max-sm:min-h-12 max-sm:content-center inline-block rounded-full bg-white px-6 py-2.5 text-[15px] font-bold text-[#070a17]"
                >
                  Abrir en la Tienda →
                </Link>
              </div>
            )}
          </div>
        </Walkout>
      )}
    </section>
  );
}
