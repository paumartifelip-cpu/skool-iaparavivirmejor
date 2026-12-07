"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import Coin from "@/components/rewards/coins/Coin";
import { badgeLook, CELEBRATIONS, NAME_COLORS } from "@/lib/rewards/card-designs";
import { buyItem, equipItem } from "@/lib/core/client-actions";
import { celebrate, fireworks, haptic, sounds } from "@/lib/core/fx";
import { FRAMES, type FrameId } from "@/lib/game/game-rules";
import { DEAL_OFF, shelfOf, SHELVES, type Item, type Slot } from "@/lib/rewards/market-items";
import PlayerCardView, { type PlayerCardData } from "@/components/rewards/club/PlayerCardView";

type Me = { name: string; avatar: string | null; card: PlayerCardData };

/** Vista previa de un artículo con TU carta, TU nombre o TU foto. */
function Preview({ item, me, big = false }: { item: Item; me: Me; big?: boolean }) {
  if (item.slot === "design")
    return <PlayerCardView card={{ ...me.card, design: item.ref }} size={big ? "md" : "xs"} interactive={big} />;
  if (item.slot === "color")
    return (
      <span className={`font-black tracking-[-0.02em] ${big ? "text-[40px]" : "text-[22px]"}`} style={NAME_COLORS[item.ref]?.css}>
        {me.name.split(" ")[0]}
      </span>
    );
  if (item.slot === "badge") return <span className={big ? "text-[110px]" : "text-[64px]"}>{badgeLook(item.ref)?.emoji}</span>;
  if (item.slot === "fx") {
    const c = CELEBRATIONS[item.ref];
    const em = c.rain.filter((e) => e !== "coin").slice(0, 3);
    return (
      <span className="relative grid place-items-center">
        <span className={`flex ${big ? "gap-2 text-[72px]" : "gap-0.5 text-[34px]"}`}>
          {em.map((e, k) => (
            <span key={k} className={k === 1 ? "-translate-y-[30%]" : ""}>
              {e}
            </span>
          ))}
        </span>
        {c.shout && (
          <span className={`mt-1 max-w-[150px] truncate rounded-full bg-[#ff2d95] px-2.5 py-0.5 font-black text-white ${big ? "max-w-none text-[22px]" : "text-[12px]"}`}>{c.shout}</span>
        )}
      </span>
    );
  }
  const size = big ? 150 : 84;
  return (
    <span className="inline-block rounded-full" style={{ width: size, height: size, padding: size * 0.07, background: FRAMES[item.ref as FrameId]?.ring }}>
      {me.avatar ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img loading="lazy" decoding="async" src={me.avatar} alt="" className="h-full w-full rounded-full object-cover" />
      ) : (
        <span className="grid h-full w-full place-items-center rounded-full bg-[#1b1f33] text-[32px] font-bold">{me.name[0]}</span>
      )}
    </span>
  );
}

const TILE_BG: Record<Slot, string> = {
  design: "radial-gradient(circle at 50% 30%,#2b3a8f,#0b1033 75%)",
  color: "radial-gradient(circle at 50% 30%,#3a2b6b,#120b2e 75%)",
  badge: "radial-gradient(circle at 50% 30%,#6b2b4a,#2e0b1c 75%)",
  frame: "radial-gradient(circle at 50% 30%,#1f6b5a,#062e24 75%)",
  fx: "radial-gradient(circle at 50% 30%,#7a4b00,#2e1500 75%)",
};

export default function MarketBoard({
  items,
  owned,
  equipped,
  balance,
  deal,
  prices,
  me,
}: {
  items: Item[];
  owned: string[];
  equipped: Record<Slot, string | null>;
  balance: number;
  deal: string;
  prices: Record<string, number>;
  me: Me;
}) {
  const router = useRouter();
  const [sel, setSel] = useState(deal);
  const [pending, start] = useTransition();
  const item = items.find((i) => i.id === sel) ?? items[0];
  const dealItem = items.find((i) => i.id === deal)!;
  const has = (i: Item) => owned.includes(i.id);
  const wearing = (i: Item) => equipped[i.slot] === i.ref;

  function focus(id: string) {
    if (id === sel) return;
    setSel(id);
    sounds.pop();
  }

  function buy(i: Item) {
    start(async () => {
      try {
        await buyItem(i.id);
        sounds.coins();
        sounds.fanfare();
        if (i.slot === "fx") celebrate(CELEBRATIONS[i.ref]);
        else fireworks(4);
        haptic([20, 40, 60]);
        router.refresh();
      } catch (e) {
        alert((e as Error).message);
      }
    });
  }

  function wear(i: Item, on: boolean) {
    start(async () => {
      try {
        await equipItem(i.slot, on ? i.ref : null);
        sounds.done();
        router.refresh();
      } catch (e) {
        alert((e as Error).message);
      }
    });
  }

  const price = (i: Item) => prices[i.id] ?? i.price;

  return (
    <div className="space-y-10">
      {/* Oferta del día */}
      <section className="relative overflow-hidden rounded-[32px] ring-1 ring-white/10">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_80%_40%,#ff2d95_0%,#5a16b8_35%,#0b0a24_75%)]" />
        <div className="relative grid items-center gap-8 p-8 sm:p-12 md:grid-cols-[1fr_auto]">
          <div className="max-w-[520px]">
            <p className="text-[13px] font-semibold uppercase tracking-[.22em] text-[#ffb3e0]">Oferta del día · −{Math.round(DEAL_OFF * 100)} %</p>
            <h1 className="mt-3 text-[42px] font-bold leading-[1.02] tracking-[-0.035em] sm:text-[56px]">{dealItem.name}</h1>
            <p className="mt-3 text-[18px] text-white/75">{dealItem.text} Mañana habrá otra.</p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Action item={dealItem} has={has(dealItem)} wearing={wearing(dealItem)} price={price(dealItem)} balance={balance} pending={pending} onBuy={buy} onWear={wear} big />
              {!has(dealItem) && (
                <s className="text-[18px] text-white/45">
                  {dealItem.price} <Coin size={16} />
                </s>
              )}
            </div>
          </div>
          <div className="cr-float grid place-items-center">
            <Preview item={dealItem} me={me} big />
          </div>
        </div>
      </section>

      {/* Filas por categoría */}
      {SHELVES.map((shelf) => (
        <section key={shelf}>
          <h2 className="text-[22px] font-bold tracking-[-0.01em]">
            {shelf} <span className="text-[15px] font-medium text-white/45">{items.filter((i) => shelfOf(i) === shelf).length}</span>
          </h2>
          <div className="-mx-5 overflow-x-auto px-5 pb-6 pt-4 [scrollbar-width:none]">
            <div className="flex w-max gap-4">
              {items
                .filter((i) => shelfOf(i) === shelf)
                .map((i) => (
                  <button
                    key={i.id}
                    onMouseEnter={() => focus(i.id)}
                    onFocus={() => focus(i.id)}
                    onClick={() => {
                      focus(i.id);
                      if (i.slot === "fx") celebrate(CELEBRATIONS[i.ref]);
                    }}
                    data-on={sel === i.id}
                    className="game-tile relative h-[210px] w-[160px] shrink-0 overflow-hidden rounded-[22px] text-left"
                    style={{ background: TILE_BG[i.slot] }}
                  >
                    <span className="absolute inset-x-0 top-[10%] flex h-[58%] items-center justify-center">
                      <Preview item={i} me={me} />
                    </span>
                    <span className="absolute inset-x-0 bottom-0 bg-[linear-gradient(180deg,transparent,rgba(0,0,0,.7))] p-3">
                      <b className="block truncate text-[15px]">{i.name}</b>
                      <span className="text-[13px] text-white/75">
                        {has(i) ? (wearing(i) ? "✓ Puesto" : "Tuyo") : (
                          <>
                            {price(i)} <Coin size={12} />
                            {i.id === deal && <span className="ml-1 rounded bg-[#ff2d95] px-1 text-[11px] font-bold">OFERTA</span>}
                          </>
                        )}
                      </span>
                    </span>
                  </button>
                ))}
            </div>
          </div>
          {shelfOf(item) === shelf && (
            <div key={item.id} className="cr-rise flex flex-wrap items-center justify-between gap-4 rounded-[22px] bg-white/[.06] p-5 ring-1 ring-white/10">
              <div className="min-w-0">
                <p className="text-[20px] font-bold">{item.name}</p>
                <p className="text-[15px] text-white/70">{item.text}</p>
              </div>
              {item.slot === "fx" && (
                <button onClick={() => celebrate(CELEBRATIONS[item.ref])} className="rounded-full bg-white/10 px-5 py-2.5 text-[15px] font-semibold hover:bg-white/20">
                  ▶ Probar
                </button>
              )}
              <Action item={item} has={has(item)} wearing={wearing(item)} price={price(item)} balance={balance} pending={pending} onBuy={buy} onWear={wear} />
            </div>
          )}
        </section>
      ))}
    </div>
  );
}

function Action({
  item,
  has,
  wearing,
  price,
  balance,
  pending,
  onBuy,
  onWear,
  big = false,
}: {
  item: Item;
  has: boolean;
  wearing: boolean;
  price: number;
  balance: number;
  pending: boolean;
  onBuy: (i: Item) => void;
  onWear: (i: Item, on: boolean) => void;
  big?: boolean;
}) {
  const cls = `game-cta rounded-full font-semibold transition hover:scale-[1.03] disabled:opacity-40 disabled:hover:scale-100 ${big ? "px-7 py-3 text-[17px]" : "px-5 py-2.5 text-[15px]"}`;
  if (has)
    return (
      <button onClick={() => onWear(item, !wearing)} disabled={pending} className={wearing ? `rounded-full bg-white/10 font-semibold hover:bg-white/20 ${big ? "px-7 py-3 text-[17px]" : "px-5 py-2.5 text-[15px]"}` : cls}>
        {wearing ? "Quitármelo" : "Ponérmelo"}
      </button>
    );
  const can = balance >= price;
  return (
    <button onClick={() => onBuy(item)} disabled={!can || pending} className={cls}>
      {pending ? "Comprando…" : can ? "Comprar · " : `Te faltan ${price - balance} · `}
      {!pending && (
        <>
          {price} <Coin size={big ? 16 : 14} />
        </>
      )}
    </button>
  );
}
