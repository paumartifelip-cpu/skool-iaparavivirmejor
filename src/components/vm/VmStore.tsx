"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { vmBuyBundle, vmBuyCharacter, vmBuyCopy, vmBuyExtra, vmBuyPack, vmBuyProtector } from "@/lib/client-actions";
import { sounds } from "@/lib/fx";
import { KIND_COLOR, KIND_NAME, type AbilityKind } from "@/lib/vm-rules";
import type { ShopChar } from "@/lib/vm-cards";

type Prices = {
  pack: number;
  big: { n: number; price: number };
  gold: number;
  extra: { price: number; bought: number; max: number };
  protector: { price: number; have: number; max: number };
  off: number;
};

const FILTERS: { id: "todos" | "faltan" | AbilityKind; label: string }[] = [
  { id: "todos", label: "Todos" },
  { id: "faltan", label: "Los que no tengo" },
  { id: "pique", label: "😜 Pique" },
  { id: "atacar", label: "⚔️ Atacar" },
  { id: "defender", label: "🛡️ Defender" },
  { id: "premios", label: "🪙 Premios" },
];

/** La tienda del juego: ofertas del día, sobres, ventajas y todos los personajes. Solo con monedas de la escuela. */
export default function VmStore({ chars, coins, prices }: { chars: ShopChar[]; coins: number; prices: Prices }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [toast, setToast] = useState<{ ok: boolean; text: string } | null>(null);
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["id"]>("todos");
  const deals = chars.filter((c) => c.deal);
  const list = chars.filter((c) => (filter === "todos" ? true : filter === "faltan" ? c.state === "libre" : c.kind === filter));

  function buy(fn: () => Promise<unknown>, ok: string | ((r: unknown) => string)) {
    setToast(null);
    start(async () => {
      try {
        const r = await fn();
        sounds.coins();
        setToast({ ok: true, text: typeof ok === "string" ? ok : ok(r) });
        router.refresh();
      } catch (e) {
        sounds.wrong();
        setToast({ ok: false, text: (e as Error).message });
      }
    });
  }
  const buyChar = (c: ShopChar) =>
    buy(
      () => vmBuyCharacter(c.id),
      c.course ? `🔒 ${c.name} es tuyo. Se despierta cuando acabes «${c.course}».` : `🎉 ¡${c.name} ya es tuyo! Ponlo en tus 5.`,
    );

  return (
    <div className="space-y-12">
      {toast && (
        <div
          role="status"
          className={`vm-in fixed inset-x-3 bottom-24 z-[70] mx-auto max-w-[520px] rounded-[20px] px-5 py-4 text-center text-[15px] font-medium shadow-2xl ring-1 backdrop-blur-xl sm:bottom-6 ${
            toast.ok ? "bg-[#0c1a12]/95 text-white ring-[#30d158]/40" : "bg-[#1a0c0c]/95 text-white ring-[#ff453a]/40"
          }`}
        >
          {toast.text}
          {toast.ok && /sobre/i.test(toast.text) && (
            <Link href="/juego/personajes" className="ml-2 underline">
              Abrir
            </Link>
          )}
        </div>
      )}

      {/* Ofertas del día */}
      {deals.length > 0 && (
        <section>
          <div className="flex items-end justify-between">
            <p className="text-[13px] font-medium uppercase tracking-[.2em] text-[#ff9f0a]">🔥 Ofertas de hoy · −{Math.round(prices.off * 100)} %</p>
            <p className="text-[13px] text-white/45">Cambian cada día a medianoche</p>
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            {deals.map((c) => (
              <div key={c.id} className="relative overflow-hidden rounded-[26px] bg-[linear-gradient(160deg,#3a1d06,#1a0f2e)] ring-2 ring-[#ff9f0a]/60 shadow-[0_0_50px_-14px_rgba(255,159,10,.7)]">
                <div className="relative aspect-[4/3]">
                  {c.image && <Image src={c.image} alt={c.name} fill sizes="400px" unoptimized className="object-cover" style={{ objectPosition: `50% ${c.focus ?? 30}%` }} />}
                  <span className="absolute left-3 top-3 rounded-full bg-[#ff9f0a] px-3 py-1 text-[13px] font-bold text-black">−{Math.round(prices.off * 100)} %</span>
                  <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 to-transparent p-4 pt-12">
                    <b className="block text-[20px] leading-tight">{c.name}</b>
                    <span className="text-[13px] font-semibold" style={{ color: KIND_COLOR[c.kind] }}>
                      {c.ability}
                    </span>
                    <span className="text-[13px] text-white/70">: {c.text}</span>
                  </span>
                </div>
                <div className="p-4">
                  <Action c={c} coins={coins} pending={pending} onBuy={() => buyChar(c)} onCopy={() => buy(() => vmBuyCopy(c.id), `Copia de ${c.name} comprada`)} big />
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Sobres */}
      <section>
        <p className="text-[13px] font-medium uppercase tracking-[.2em] text-white/45">Sobres</p>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <Offer
            emoji="🎁"
            title="Sobre"
            text="Copias, monedas y, con suerte, un Oro ✨ o una Leyenda 🌟."
            price={prices.pack}
            coins={coins}
            pending={pending}
            bg="linear-gradient(140deg,#1b2a55,#2c1d5e)"
            onBuy={() => buy(() => vmBuyPack(), "🎁 ¡Sobre comprado!")}
          />
          <Offer
            emoji="📦"
            title={`Lote de ${prices.big.n} sobres`}
            text={`Te ahorras ${prices.pack * prices.big.n - prices.big.price} monedas.`}
            tag="Más vendido"
            price={prices.big.price}
            coins={coins}
            pending={pending}
            bg="linear-gradient(140deg,#123a5e,#2b1d6e)"
            onBuy={() => buy(() => vmBuyBundle("lote"), `📦 ¡${prices.big.n} sobres comprados!`)}
          />
          <Offer
            emoji="✨"
            title="Sobre dorado"
            text="Trae seguro un personaje Oro: empieza en nivel 3 y con marco dorado."
            tag="Oro seguro"
            price={prices.gold}
            coins={coins}
            pending={pending}
            bg="linear-gradient(140deg,#5a3c05,#2a1a04)"
            glow
            onBuy={() => buy(() => vmBuyBundle("oro"), "✨ ¡Sobre dorado comprado!")}
          />
        </div>
      </section>

      {/* Ventajas */}
      <section>
        <p className="text-[13px] font-medium uppercase tracking-[.2em] text-white/45">Ventajas</p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Offer
            emoji="⚔️"
            title="Ataque extra"
            text={`Un ataque más hoy. Puedes comprar ${prices.extra.max} al día (llevas ${prices.extra.bought}).`}
            price={prices.extra.price}
            coins={coins}
            pending={pending}
            disabled={prices.extra.bought >= prices.extra.max}
            bg="linear-gradient(140deg,#0f3d2a,#10202e)"
            onBuy={() => buy(() => vmBuyExtra(), "⚔️ ¡Tienes un ataque más hoy!")}
          />
          <Offer
            emoji="🛡️"
            title="Protector de racha"
            text={`Si un día no juegas, tu racha sigue. Guardas ${prices.protector.max} como mucho (tienes ${prices.protector.have}).`}
            price={prices.protector.price}
            coins={coins}
            pending={pending}
            disabled={prices.protector.have >= prices.protector.max}
            bg="linear-gradient(140deg,#10305e,#10202e)"
            onBuy={() => buy(() => vmBuyProtector(), "🛡️ Protector guardado")}
          />
        </div>
      </section>

      {/* Todos los personajes */}
      <section>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[13px] font-medium uppercase tracking-[.2em] text-white/45">Todos los personajes · {chars.length}</p>
            <p className="mt-1 text-[15px] text-white/60">Los de un curso llegan con candado 🔒 y se despiertan al acabar su curso.</p>
          </div>
        </div>
        <div className="mt-4 flex gap-2 overflow-x-auto pb-1">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`shrink-0 rounded-full px-4 py-2 text-[14px] font-medium transition ${filter === f.id ? "vm-white" : "bg-white/[.07] text-white/75 hover:bg-white/15"}`}
            >
              {f.label}
            </button>
          ))}
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {list.map((c) => (
            <div key={c.id} className={`flex flex-col overflow-hidden rounded-[20px] bg-white/[.05] ring-1 ${c.deal ? "ring-[#ff9f0a]/60" : "ring-white/10"}`}>
              <div className="relative aspect-[3/4]">
                {c.image && (
                  <Image
                    src={c.image}
                    alt={c.name}
                    fill
                    sizes="240px"
                    unoptimized
                    className={`object-cover ${c.state === "tienes" ? "" : c.state === "candado" ? "opacity-50 grayscale" : ""}`}
                    style={{ objectPosition: `50% ${c.focus ?? 30}%` }}
                  />
                )}
                <span className="absolute left-2 top-2 rounded-full px-2 py-0.5 text-[11.5px] font-bold text-black" style={{ background: KIND_COLOR[c.kind] }}>
                  {KIND_NAME[c.kind]}
                </span>
                {c.state === "tienes" && <span className="absolute right-2 top-2 rounded-full vm-white px-2 py-0.5 text-[11.5px] font-bold">✓ Tuyo</span>}
                {c.state === "candado" && <span className="absolute right-2 top-2 rounded-full bg-black/70 px-2 py-0.5 text-[11.5px] font-bold">🔒</span>}
                {c.deal && c.state === "libre" && <span className="absolute right-2 top-2 rounded-full bg-[#ff9f0a] px-2 py-0.5 text-[11.5px] font-bold text-black">Oferta</span>}
                <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/95 via-black/60 to-transparent p-2.5 pt-12 text-[12px] leading-snug">
                  <b className="block truncate text-[14px]">{c.name}</b>
                  <span className="font-semibold" style={{ color: KIND_COLOR[c.kind] }}>
                    {c.ability}
                  </span>
                  <span className="line-clamp-2 text-white/70">{c.text}</span>
                </span>
              </div>
              <div className="p-2.5">
                <Action c={c} coins={coins} pending={pending} onBuy={() => buyChar(c)} onCopy={() => buy(() => vmBuyCopy(c.id), `Copia de ${c.name} comprada`)} />
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function Action({ c, coins, pending, onBuy, onCopy, big }: { c: ShopChar; coins: number; pending: boolean; onBuy: () => void; onCopy: () => void; big?: boolean }) {
  const cls = `w-full rounded-full font-semibold transition disabled:opacity-40 ${big ? "py-3 text-[16px]" : "py-2 text-[13px]"}`;
  if (c.state === "candado")
    return <p className={`text-center text-white/55 ${big ? "text-[14px]" : "text-[12px]"} leading-tight`}>🔒 Acaba «{c.course}» para despertarlo</p>;
  if (c.state === "tienes")
    return (
      <button type="button" disabled={pending || coins < c.copyPrice} onClick={onCopy} className={`${cls} bg-white/10 hover:bg-white/20`}>
        + Copia · {c.copyPrice} 🪙
      </button>
    );
  return (
    <button type="button" disabled={pending || coins < c.price} onClick={onBuy} className={`${cls} vm-white hover:scale-[1.03]`}>
      Comprar · {c.deal && <s className="mr-1 opacity-50">{c.full}</s>}
      {c.price} 🪙
    </button>
  );
}

function Offer({
  emoji,
  title,
  text,
  price,
  coins,
  pending,
  bg,
  tag,
  glow,
  disabled,
  onBuy,
}: {
  emoji: string;
  title: string;
  text: string;
  price: number;
  coins: number;
  pending: boolean;
  bg: string;
  tag?: string;
  glow?: boolean;
  disabled?: boolean;
  onBuy: () => void;
}) {
  return (
    <div
      className={`relative flex flex-col rounded-[26px] p-6 ring-1 ring-white/15 transition hover:-translate-y-1 ${glow ? "shadow-[0_0_50px_-12px_rgba(255,214,10,.65)] ring-[#ffd60a]/50" : ""}`}
      style={{ background: bg }}
    >
      {tag && <span className="absolute right-4 top-4 rounded-full bg-white/15 px-3 py-1 text-[12px] font-semibold">{tag}</span>}
      <span className="text-[40px] leading-none">{emoji}</span>
      <h3 className="mt-3 text-[21px] font-semibold">{title}</h3>
      <p className="mt-1 flex-1 text-[14.5px] text-white/70">{text}</p>
      <button
        type="button"
        disabled={pending || disabled || coins < price}
        onClick={onBuy}
        className="mt-5 rounded-full vm-white py-3 text-[16px] font-semibold transition hover:scale-[1.03] disabled:bg-white/20 disabled:text-white/50"
      >
        {disabled ? "Hoy ya no" : `${price} 🪙`}
      </button>
    </div>
  );
}
