"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { vmBuyCopy, vmGift, vmOpenPack, vmSaveFive, vmSell, vmUpgrade } from "@/lib/client-actions";
import { fireworks, haptic, sounds } from "@/lib/fx";
import { LEVEL_COST, MAX_LEVEL } from "@/lib/card-levels";
import { FIVE, SELL_PRICE } from "@/lib/vm-rules";

export type CardView = {
  id: string;
  name: string;
  image: string | null;
  rarity: string;
  level: number;
  copies: number;
  version: string;
  text: string | null;
  abilityName: string | null;
  kind: "atacar" | "defender" | "premios" | null;
};
type Locked = { id: string; name: string; image: string | null; version: string; course: string | null };
type Mate = { id: string; name: string };
type Drop = {
  kind: "copia" | "monedas" | "oro" | "leyenda" | "especial";
  coins?: number;
  card?: { name: string; image: string | null; text: string | null; locked: boolean; course?: string | null };
};

const KIND = { atacar: "#30d158", defender: "#3b8bff", premios: "#ff9f0a" } as const;
const ring = (v: string) => (v === "leyenda" ? "ring-2 ring-[#bf5af2] shadow-[0_0_40px_-6px_rgba(191,90,242,.7)]" : v === "oro" ? "ring-2 ring-[#ffd60a] shadow-[0_0_30px_-8px_rgba(255,214,10,.6)]" : "ring-1 ring-white/10");

/** Tus personajes: sobres, tus 5, subir de nivel y, si lo tienes abierto, vender, comprar y regalar. */
export default function VmCards({
  cards,
  locked,
  five: initialFive,
  packs,
  coins,
  shop,
  social,
  mates,
  buyPrice,
}: {
  cards: CardView[];
  locked: Locked[];
  five: string[];
  packs: number;
  coins: number;
  shop: boolean;
  social: boolean;
  mates: Mate[];
  buyPrice: Record<string, number>;
}) {
  const router = useRouter();
  const [five, setFive] = useState(initialFive);
  const [sel, setSel] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [opening, setOpening] = useState<{ phase: "light" | "show"; drop: Drop } | null>(null);
  const [giftTo, setGiftTo] = useState("");
  const [pending, start] = useTransition();
  const dirty = JSON.stringify(five) !== JSON.stringify(initialFive);
  const card = sel ? cards.find((c) => c.id === sel) : null;

  function run(fn: () => Promise<unknown>, ok?: string) {
    setMsg(null);
    start(async () => {
      try {
        await fn();
        if (ok) setMsg(ok);
        sounds.coins();
        router.refresh();
      } catch (e) {
        sounds.wrong();
        setMsg((e as Error).message);
      }
    });
  }
  function toggleFive(id: string) {
    setFive((f) => (f.includes(id) ? f.filter((x) => x !== id) : f.length >= FIVE ? f : [...f, id]));
  }
  function open() {
    start(async () => {
      try {
        const r = await vmOpenPack();
        setOpening({ phase: "light", drop: r.drop });
        sounds.riser(1.8);
        setTimeout(() => {
          setOpening({ phase: "show", drop: r.drop });
          if (r.drop.kind === "leyenda") {
            sounds.legendary();
            fireworks(5);
          } else if (r.drop.kind === "oro") sounds.shimmer();
          else sounds.impact();
          haptic([20, 40, 30]);
        }, 2000);
      } catch (e) {
        setMsg((e as Error).message);
      }
    });
  }
  const light = (d: Drop) =>
    d.kind === "leyenda"
      ? "radial-gradient(circle,#e3b5ff 0%,#8e2de2 40%,#1a0533 75%)"
      : d.kind === "oro"
        ? "radial-gradient(circle,#fff3b0 0%,#ffb300 40%,#2a1a00 75%)"
        : "radial-gradient(circle,#ffffff 0%,#7a8cb0 35%,#0a0f1d 75%)";

  return (
    <div className="space-y-12">
      {opening && (
        <div className="fixed inset-0 z-[200] grid place-items-center bg-black p-6" role="dialog" aria-modal>
          {opening.phase === "light" ? (
            <div className="h-[70vmin] w-[70vmin] animate-pulse rounded-full blur-2xl" style={{ background: light(opening.drop) }} />
          ) : (
            <div className="cr-rise max-w-[420px] text-center">
              <p className="text-[13px] font-medium uppercase tracking-[.22em] text-white/55">
                {opening.drop.kind === "leyenda" ? "🌟 Leyenda" : opening.drop.kind === "oro" ? "✨ Oro" : opening.drop.kind === "especial" ? "Personaje especial" : opening.drop.kind === "monedas" ? "Monedas" : "Copia"}
              </p>
              {opening.drop.card?.image && (
                <div className={`relative mx-auto mt-6 aspect-[3/4] w-[240px] overflow-hidden rounded-[28px] ${ring(opening.drop.kind)}`}>
                  <Image src={opening.drop.card.image} alt="" fill sizes="240px" unoptimized className={`object-cover ${opening.drop.card.locked ? "grayscale" : ""}`} />
                  {opening.drop.card.locked && <span className="absolute inset-0 grid place-items-center bg-black/40 text-[56px]">🔒</span>}
                </div>
              )}
              <h2 className="mt-6 text-[32px] font-semibold tracking-[-0.03em]">
                {opening.drop.kind === "monedas" ? `+${opening.drop.coins} monedas` : opening.drop.card?.name}
              </h2>
              {opening.drop.card?.locked ? (
                <p className="mt-2 text-[17px] text-white/70">Acaba el curso «{opening.drop.card.course}» para despertarlo.</p>
              ) : (
                opening.drop.card?.text && <p className="mt-2 text-[17px] text-white/70">{opening.drop.card.text[0].toUpperCase() + opening.drop.card.text.slice(1)}.</p>
              )}
              <button
                type="button"
                autoFocus
                onClick={() => {
                  setOpening(null);
                  router.refresh();
                }}
                className="mt-10 rounded-full vm-white px-10 py-4 text-[17px] font-semibold"
              >
                Seguir
              </button>
            </div>
          )}
        </div>
      )}

      {packs > 0 && (
        <button
          type="button"
          onClick={open}
          disabled={pending}
          className="flex w-full items-center justify-between rounded-[26px] bg-[linear-gradient(120deg,#1b2a55,#3b1d6e)] p-6 text-left ring-1 ring-white/15 transition hover:scale-[1.01] hover:shadow-[0_0_50px_-10px_rgba(123,47,247,.7)]"
        >
          <span>
            <span className="block text-[22px] font-semibold">🎁 Tienes {packs === 1 ? "1 sobre" : `${packs} sobres`}</span>
            <span className="mt-1 block text-[15px] text-white/65">Puede salir un Oro o una Leyenda de cualquier personaje.</span>
          </span>
          <span className="rounded-full vm-white px-6 py-3 text-[16px] font-semibold">Abrir</span>
        </button>
      )}

      <section>
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-[13px] font-medium uppercase tracking-[.2em] text-white/45">Tus 5</p>
            <p className="mt-1 text-[15px] text-white/60">Solo cuentan las habilidades de los 5 que llevas puestos. Toca un personaje para ponerlo o quitarlo.</p>
          </div>
          {dirty && (
            <button
              type="button"
              disabled={pending}
              onClick={() => run(() => vmSaveFive(five), "Guardado")}
              className="shrink-0 rounded-full vm-white px-6 py-3 text-[15px] font-semibold"
            >
              Guardar
            </button>
          )}
        </div>
        <div className="mt-4 grid grid-cols-5 gap-3">
          {Array.from({ length: FIVE }, (_, i) => cards.find((c) => c.id === five[i])).map((c, i) => (
            <button
              key={c?.id ?? `e${i}`}
              type="button"
              onClick={() => c && toggleFive(c.id)}
              className={`relative aspect-[3/4] overflow-hidden rounded-[18px] bg-white/[.05] transition hover:-translate-y-1 ${c ? ring(c.version) : "ring-1 ring-dashed ring-white/15"}`}
            >
              {c?.image && <Image src={c.image} alt={c.name} fill sizes="200px" unoptimized className="object-cover" />}
              {c && (
                <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 to-transparent p-2 pt-8 text-left text-[12px]">
                  <b className="block truncate text-[13px]">{c.name}</b>
                  <span style={{ color: c.kind ? KIND[c.kind] : undefined }}>{c.abilityName}</span>
                </span>
              )}
            </button>
          ))}
        </div>
      </section>

      {msg && <p className="text-center text-[15px] text-white/80">{msg}</p>}

      <section>
        <p className="text-[13px] font-medium uppercase tracking-[.2em] text-white/45">Tu colección · {cards.length}</p>
        <div className="mt-4 grid grid-cols-3 gap-3 sm:grid-cols-5 lg:grid-cols-6">
          {cards.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setSel(c.id === sel ? null : c.id)}
              className={`group relative aspect-[3/4] overflow-hidden rounded-[18px] bg-white/[.05] transition duration-300 hover:-translate-y-1 hover:scale-[1.02] ${ring(c.version)} ${
                sel === c.id ? "outline outline-2 outline-offset-4 outline-white" : ""
              }`}
            >
              {c.image && <Image src={c.image} alt={c.name} fill sizes="180px" unoptimized className="object-cover" />}
              {five.includes(c.id) && <span className="absolute right-2 top-2 grid h-6 w-6 place-items-center rounded-full vm-white text-[12px] font-bold">✓</span>}
              <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 to-transparent p-2 pt-8 text-left text-[12px]">
                <b className="block truncate text-[13px]">{c.name}</b>
                <span className="text-white/65">
                  Nv {c.level}
                  {c.copies > 0 ? ` · ${c.copies} rep.` : ""}
                </span>
              </span>
            </button>
          ))}
        </div>
      </section>

      {card && (
        <div className="fixed inset-x-3 bottom-3 z-[60] mx-auto max-w-[560px] rounded-[26px] bg-[#0c1222]/95 p-5 ring-1 ring-white/15 backdrop-blur-xl">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-[22px] font-semibold">
                {card.name}
                {card.version !== "normal" && <span className="ml-2 text-[14px]">{card.version === "leyenda" ? "🌟 Leyenda" : "✨ Oro"}</span>}
              </h3>
              <p className="mt-1 text-[15px] text-white/70">
                <span style={{ color: card.kind ? KIND[card.kind] : undefined }}>{card.abilityName}</span>
                {card.text ? `: ${card.text}` : ""}
              </p>
              <p className="mt-1 text-[14px] text-white/50">
                Nivel {card.level} de {MAX_LEVEL} · {card.copies} {card.copies === 1 ? "copia repetida" : "copias repetidas"}
              </p>
            </div>
            <button type="button" onClick={() => setSel(null)} className="grid h-8 w-8 place-items-center rounded-full bg-white/10" aria-label="Cerrar">
              ×
            </button>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" onClick={() => toggleFive(card.id)} className="rounded-full bg-white/10 px-4 py-2.5 text-[14px] font-medium hover:bg-white/20">
              {five.includes(card.id) ? "Quitar de tus 5" : "Poner en tus 5"}
            </button>
            {card.level < MAX_LEVEL && (
              <button
                type="button"
                disabled={pending || card.copies < LEVEL_COST[card.level].copies || coins < LEVEL_COST[card.level].coins}
                onClick={() => run(() => vmUpgrade(card.id), "¡Ha subido de nivel!")}
                className="rounded-full vm-white px-4 py-2.5 text-[14px] font-semibold disabled:bg-white/20 disabled:text-white/50"
              >
                Subir a nivel {card.level + 1} · {LEVEL_COST[card.level].copies} copias + {LEVEL_COST[card.level].coins}
              </button>
            )}
            {shop && card.copies > 0 && card.version !== "leyenda" && (
              <button type="button" disabled={pending} onClick={() => run(() => vmSell(card.id), "Vendida")} className="rounded-full bg-white/10 px-4 py-2.5 text-[14px] font-medium hover:bg-white/20">
                Vender una repetida · +{SELL_PRICE[card.rarity] ?? 5}
              </button>
            )}
            {shop && (
              <button
                type="button"
                disabled={pending || coins < (buyPrice[card.rarity] ?? 20)}
                onClick={() => run(() => vmBuyCopy(card.id), "Copia comprada")}
                className="rounded-full bg-white/10 px-4 py-2.5 text-[14px] font-medium hover:bg-white/20 disabled:opacity-40"
              >
                Comprar una copia · {buyPrice[card.rarity] ?? 20}
              </button>
            )}
          </div>
          {social && card.copies > 0 && mates.length > 0 && (
            <div className="mt-3 flex gap-2">
              <select value={giftTo} onChange={(e) => setGiftTo(e.target.value)} className="min-w-0 flex-1 rounded-full bg-white/10 px-4 py-2.5 text-[14px] text-white">
                <option value="">Regalar una repetida a…</option>
                {mates.map((m) => (
                  <option key={m.id} value={m.id} className="text-black">
                    {m.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={!giftTo || pending}
                onClick={() => run(() => vmGift(giftTo, card.id), "¡Regalado!")}
                className="rounded-full vm-white px-4 py-2.5 text-[14px] font-semibold disabled:opacity-40"
              >
                Regalar
              </button>
            </div>
          )}
        </div>
      )}

      {locked.length > 0 && (
        <section>
          <p className="text-[13px] font-medium uppercase tracking-[.2em] text-white/45">Con candado 🔒</p>
          <div className="mt-4 grid grid-cols-3 gap-3 sm:grid-cols-5 lg:grid-cols-6">
            {locked.map((l) => (
              <div key={l.id} className={`relative aspect-[3/4] overflow-hidden rounded-[18px] bg-white/[.05] ${ring(l.version)}`}>
                {l.image && <Image src={l.image} alt={l.name} fill sizes="180px" unoptimized className="object-cover opacity-50 grayscale" />}
                <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/95 to-transparent p-2 pt-10 text-[12px] leading-tight">
                  <b className="block text-[13px]">
                    🔒 {l.name} {l.version === "leyenda" ? "🌟" : "✨"}
                  </b>
                  <span className="text-white/70">Acaba «{l.course}» para despertarlo</span>
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
