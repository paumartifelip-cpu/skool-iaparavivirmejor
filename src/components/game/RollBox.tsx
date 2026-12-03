"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import Coin from "@/components/coins/Coin";
import Dice from "@/components/game/Dice";
import { reroll as doReroll, seeRoll } from "@/lib/client-actions";
import { burst, fireworks, haptic, sounds } from "@/lib/fx";
import { fmtMult } from "@/lib/game-rules";

type Thumb = { id: string; name: string; image: string | null; focus: number; pay: number };
export type NumberRow = { n: number; chance: string; pay: number; cards: Thumb[] };
type Hit = {
  id: string;
  name: string;
  image: string | null;
  focus: number;
  level: number;
  holo: boolean;
  mult: number;
  pay: number;
  single?: boolean;
  event?: number;
};
type Result = { d1: number; d2: number; sum: number; total: number; consolation?: number; hits: Hit[] };
export type RerollInfo = { level: number; can: boolean; wait: number; usedToday: boolean; every: number };
type Reroll = { d1: number; d2: number; sum: number; total: number; extra: number; before: number; hits: Hit[] };

function useCountdown(serverNow: number, target: string) {
  const [now, setNow] = useState(serverNow);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const ms = Math.max(0, Date.parse(target) - now);
  const h = Math.floor(ms / 36e5);
  const m = Math.floor((ms % 36e5) / 6e4);
  const s = Math.floor((ms % 6e4) / 1000);
  return { ms, text: `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}` };
}

function CardThumb({ c, size = 44 }: { c: { name: string; image: string | null; focus: number }; size?: number }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={c.image ?? "/favicon.ico"}
      alt={c.name}
      title={c.name}
      className="shrink-0 rounded-[8px] border-2 border-white object-cover shadow"
      style={{ width: size, height: size * 1.4, objectPosition: `50% ${c.focus}%` }}
    />
  );
}

export default function RollBox({
  serverNow,
  nextAt,
  out,
  seen,
  today,
  numbers,
  recent,
  demo = false,
  reroll,
  eventNote,
}: {
  demo?: boolean;
  reroll?: RerollInfo | null;
  eventNote?: string | null;
  serverNow: number;
  nextAt: string;
  out: boolean;
  seen: boolean;
  today: Result | null;
  numbers: NumberRow[];
  recent: { day: string; sum: number; won: number }[];
}) {
  const router = useRouter();
  const { ms, text } = useCountdown(serverNow, nextAt);
  const [phase, setPhase] = useState<"wait" | "ready" | "rolling" | "done">(demo ? "ready" : !out ? "wait" : seen ? "done" : "ready");
  const [faces, setFaces] = useState<[number, number]>(today ? [today.d1, today.d2] : [3, 4]);
  const [result, setResult] = useState<Result | null>(seen ? today : null);
  const [error, setError] = useState("");
  const [rr, setRr] = useState<Reroll | null>(null);
  const [rrBusy, setRrBusy] = useState(false);
  const [rrFaces, setRrFaces] = useState<[number, number]>([1, 1]);
  const boxRef = useRef<HTMLDivElement>(null);
  const refreshed = useRef(false);

  // Cuando llegan las 20:00 con la página abierta, se recarga para que aparezca el botón.
  useEffect(() => {
    if (!demo && ms === 0 && !refreshed.current && (phase === "wait" || phase === "done")) {
      refreshed.current = true;
      router.refresh();
    }
  }, [ms, phase, router, demo]);

  /** Tirada de prueba (solo para enseñarla): no cobra nada. La mitad de las veces sale uno de tus números. */
  function demoRoll(): Result {
    const withCards = numbers.filter((r) => r.cards.length);
    let d1 = 1 + Math.floor(Math.random() * 6);
    let d2 = 1 + Math.floor(Math.random() * 6);
    if (withCards.length && Math.random() < 0.5) {
      const n = withCards[Math.floor(Math.random() * withCards.length)].n;
      const options = [1, 2, 3, 4, 5, 6].filter((a) => n - a >= 1 && n - a <= 6);
      d1 = options[Math.floor(Math.random() * options.length)];
      d2 = n - d1;
    }
    const row = numbers.find((r) => r.n === d1 + d2);
    const hits = (row?.cards ?? []).map((c) => ({ ...c, level: 1, holo: false, mult: 1 }));
    return { d1, d2, sum: d1 + d2, total: hits.reduce((t, h) => t + h.pay, 0), hits };
  }

  async function reveal() {
    setError("");
    setPhase("rolling");
    sounds.drumroll(2.2);
    haptic([10, 30, 10, 30, 10, 30]);
    const started = Date.now();
    const spin = setInterval(() => setFaces([1 + Math.floor(Math.random() * 6), 1 + Math.floor(Math.random() * 6)]), 90);
    try {
      const r = demo ? demoRoll() : await seeRoll();
      await new Promise((ok) => setTimeout(ok, Math.max(0, 2200 - (Date.now() - started))));
      clearInterval(spin);
      setFaces([r.d1, r.d2]);
      setResult(r);
      setPhase("done");
      sounds.impact();
      if (r.total > 0) {
        setTimeout(() => {
          sounds.coins();
          haptic([30, 40, 60]);
          if (boxRef.current) burst(boxRef.current, { emoji: ["coin"], count: Math.min(30, 8 + r.total), spread: 160, size: 12 });
          if (r.total >= 20) fireworks(4);
        }, 350);
      }
      if (!demo) router.refresh();
    } catch (e) {
      clearInterval(spin);
      setPhase("ready");
      setError((e as Error).message);
    }
  }

  /** Casino: tirada propia. Si sale mejor, cobra la diferencia. */
  async function doRerollNow() {
    setError("");
    setRrBusy(true);
    sounds.drumroll(1.6);
    const started = Date.now();
    const spin = setInterval(() => setRrFaces([1 + Math.floor(Math.random() * 6), 1 + Math.floor(Math.random() * 6)]), 90);
    try {
      const r = await doReroll();
      await new Promise((ok) => setTimeout(ok, Math.max(0, 1600 - (Date.now() - started))));
      clearInterval(spin);
      setRrFaces([r.d1, r.d2]);
      setRr(r);
      sounds.impact();
      if (r.extra > 0) {
        setTimeout(() => {
          sounds.coins();
          if (boxRef.current) burst(boxRef.current, { emoji: ["coin"], count: Math.min(30, 8 + r.extra), spread: 160, size: 12 });
        }, 300);
      }
      router.refresh();
    } catch (e) {
      clearInterval(spin);
      setError((e as Error).message);
    } finally {
      setRrBusy(false);
    }
  }

  const sum = result?.sum ?? null;

  return (
    <section id="tirada" className="scroll-mt-44 overflow-hidden rounded-[28px] bg-white shadow-[0_1px_2px_rgba(0,0,0,.04),0_12px_40px_rgba(0,0,0,.05)]">
      {/* Escenario de los dados */}
      <div
        ref={boxRef}
        className="relative flex flex-col items-center gap-5 px-6 py-8 text-center text-white"
        style={{ background: "radial-gradient(120% 90% at 50% 0%, #3a3a3c 0%, #1d1d1f 55%, #000 100%)" }}
      >
        <p className="text-[13px] font-bold uppercase tracking-[.2em] text-white/60">🎲 La tirada de la escuela · cada día a las 20:00</p>
        {eventNote && <p className="-mt-2 rounded-full bg-[#ffcd2e]/15 px-3 py-1 text-[13px] font-bold text-[#ffcd2e]">{eventNote}</p>}

        {phase === "wait" && (
          <>
            <div className="flex gap-4 opacity-40">
              <Dice value={5} />
              <Dice value={2} />
            </div>
            <div>
              <p className="text-[15px] text-white/70">La tirada de hoy sale en</p>
              <p className="text-[44px] font-extrabold tabular-nums leading-none">{text}</p>
            </div>
          </>
        )}

        {phase === "ready" && (
          <>
            <div className="cr-float flex gap-4">
              <Dice value={faces[0]} />
              <Dice value={faces[1]} />
            </div>
            <button
              onClick={reveal}
              className="cr-pulse rounded-full bg-[#ffcd2e] px-7 py-3.5 text-[18px] font-extrabold text-[#1b1240] shadow-[0_10px_30px_rgba(255,205,46,.45)] hover:brightness-105"
            >
              ¡Ya ha salido! Ver la tirada de hoy
            </button>
            {error && <p className="text-[14px] text-[#ffb4ab]">{error}</p>}
          </>
        )}

        {phase === "rolling" && (
          <>
            <div className="flex gap-4">
              <Dice value={faces[0]} className="animate-[spin_.5s_linear_infinite]" />
              <Dice value={faces[1]} className="animate-[spin_.6s_linear_infinite_reverse]" />
            </div>
            <p className="text-[18px] font-bold text-white/80">Rodando…</p>
          </>
        )}

        {phase === "done" && result && (
          <>
            <div className="cr-appear flex items-center gap-4">
              <Dice value={faces[0]} />
              <span className="text-[28px] font-bold text-white/50">+</span>
              <Dice value={faces[1]} />
              <span className="text-[28px] font-bold text-white/50">=</span>
              <span className="grid h-[84px] min-w-[84px] place-items-center rounded-[22%] bg-[#ffcd2e] px-3 text-[48px] font-black text-[#1b1240] shadow-[0_0_30px_rgba(255,205,46,.6)]">
                {result.sum}
              </span>
            </div>
            {result.total > 0 ? (
              <div className="cr-rise">
                <p className="text-[26px] font-extrabold">
                  ¡Ha salido tu número! +{result.total} <Coin />
                </p>
                <div className="mt-3 flex flex-wrap justify-center gap-3">
                  {result.hits.map((h) => (
                    <div key={h.id} className="flex items-center gap-2 rounded-2xl bg-white/10 py-1.5 pl-1.5 pr-3 text-left backdrop-blur">
                      <CardThumb c={h} size={36} />
                      <div className="text-[13px] leading-tight">
                        <b>{h.name}</b>
                        <div className="text-white/70">
                          +{h.pay} <Coin size={12} />
                          {h.level > 1 && ` · nivel ${h.level}`}
                          {h.holo && " · holo ×2"}
                          {h.mult > 1 && ` · familia ${fmtMult(h.mult)}`}
                          {h.single && " · 🔭 en un dado"}
                          {(h.event ?? 1) > 1 && " · evento ×2"}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : result.consolation ? (
              <div className="cr-rise max-w-[460px]">
                <p className="text-[24px] font-semibold tracking-[-0.02em]">
                  Premio de consuelo: +{result.consolation} <Coin />
                </p>
                <p className="mt-1 text-[15px] text-white/75">
                  Hoy tampoco ha salido tu número, pero llevabas 5 tiradas sin suerte. Cuando la suerte no llega, la escuela te da algo seguro.
                </p>
              </div>
            ) : (
              <p className="max-w-[440px] text-[16px] text-white/75">
                Hoy no ha salido ninguno de tus números. ¡Mañana más! Cuantos más cromos tengas, más números cubres.
              </p>
            )}
            {!demo && reroll && reroll.level > 0 && (
              <div className="w-full max-w-[480px] rounded-2xl border border-white/15 bg-white/[.06] p-3 text-[14px]">
                {rr || rrBusy ? (
                  <div className="flex items-center justify-center gap-3">
                    <span className="text-white/70">🎰 Tu tirada:</span>
                    <Dice value={rrFaces[0]} size={38} className={rrBusy ? "animate-[spin_.5s_linear_infinite]" : ""} />
                    <Dice value={rrFaces[1]} size={38} className={rrBusy ? "animate-[spin_.6s_linear_infinite_reverse]" : ""} />
                    {rr && !rrBusy && (
                      <b className="text-left">
                        = {rr.sum} ·{" "}
                        {rr.extra > 0 ? (
                          <>
                            ¡Mejor! +{rr.extra} <Coin size={13} /> más
                          </>
                        ) : (
                          "No mejora: te quedas con la de la escuela"
                        )}
                      </b>
                    )}
                  </div>
                ) : reroll.can ? (
                  <button onClick={doRerollNow} className="font-bold text-[#ffcd2e] hover:underline">
                    🎰 Casino: repetir mi tirada (si sale mejor, cobras la diferencia)
                  </button>
                ) : (
                  <span className="text-white/60">
                    🎰 Casino:{" "}
                    {reroll.usedToday
                      ? "hoy ya has repetido tu tirada."
                      : reroll.wait
                        ? `podrás repetir dentro de ${reroll.wait} ${reroll.wait === 1 ? "día" : "días"}.`
                        : "mira primero la tirada de hoy."}
                  </span>
                )}
                {error && phase === "done" && <p className="mt-1 text-[#ffb4ab]">{error}</p>}
              </div>
            )}
            {demo ? (
              <button
                onClick={() => setPhase("ready")}
                className="rounded-full border border-white/25 px-5 py-2 text-[14px] font-bold hover:bg-white/10"
              >
                🎲 Probar otra tirada
              </button>
            ) : (
              <p className="text-[14px] text-white/55">
                Próxima tirada en <b className="tabular-nums text-white/80">{text}</b>
              </p>
            )}
          </>
        )}
      </div>

      {/* Cómo funciona + tus números */}
      <div className="p-6">
        <h3 className="text-[18px] font-bold">Tus números</h3>
        <p className="mt-1 text-[15px] text-ink-2">
          Cada cromo tiene un número del 2 al 12. Si sale su número en la tirada, cobras. El 7 sale mucho y paga poco; el 2 y el 12 salen
          muy poco y pagan mucho.
        </p>
        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
          {numbers.map((row) => {
            const hit = sum === row.n;
            const mine = row.cards.length > 0;
            return (
              <div
                key={row.n}
                className={`rounded-2xl border p-3 transition ${
                  hit ? "border-[#ffcd2e] bg-[#fff8dc] shadow-[0_0_0_3px_rgba(255,205,46,.35)]" : mine ? "border-transparent bg-page" : "border-line bg-white"
                }`}
              >
                <div className="flex items-baseline justify-between">
                  <span className={`text-[28px] font-black leading-none ${mine ? "text-ink" : "text-[#c7c7cc]"}`}>{row.n}</span>
                  <span className="text-[11px] font-semibold text-mute">{row.chance}</span>
                </div>
                <p className="mt-1 text-[12px] text-ink-2">
                  Paga {row.pay} <Coin size={11} /> por cromo
                </p>
                <div className="mt-2 flex min-h-[40px] flex-wrap gap-1">
                  {mine ? (
                    row.cards.map((c) => (
                      <div key={c.id} className="relative">
                        <CardThumb c={c} size={28} />
                        <span className="absolute -bottom-1 -right-1 rounded-full bg-ink px-1 text-[10px] font-bold text-white">{c.pay}</span>
                      </div>
                    ))
                  ) : (
                    <span className="text-[12px] text-mute">Ningún cromo tuyo</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
        {recent.length > 0 && (
          <p className="mt-4 flex flex-wrap items-center gap-1.5 text-[13px] text-mute">
            Últimas tiradas:
            {recent.map((r) => (
              <span
                key={r.day}
                className={`rounded-full px-2.5 py-0.5 font-semibold ${r.won > 0 ? "bg-[#fff1c2] text-[#8a5a00]" : "bg-page text-ink-2"}`}
                title={`${r.day.split("-").reverse().join("/")}: salió el ${r.sum}${r.won > 0 ? `, ganaste ${r.won}` : ""}`}
              >
                {r.sum}
                {r.won > 0 && (
                  <>
                    {" "}
                    · +{r.won} <Coin size={11} />
                  </>
                )}
              </span>
            ))}
          </p>
        )}
      </div>
    </section>
  );
}
