"use client";

import Image from "next/image";
import Link from "next/link";
import Coin from "@/components/rewards/coins/Coin";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { vmClaimAlbum, vmOpenPack } from "@/lib/core/client-actions";
import { sounds } from "@/lib/core/fx";
import { KIND_COLOR, KIND_NAME, TIER_ORDER, TIERS, type AbilityKind, type Tier } from "@/lib/game/vm-rules";
import VmPackReveal, { type Drop } from "./VmPackReveal";

export type CardView = {
  id: string;
  name: string;
  image: string | null;
  tier: Tier;
  have: boolean;
  ability: string;
  kind: AbilityKind;
  text: string;
  beatenBy: string | null;
};
type Album = { cards: number; perDay: number; iman: number; days: number; coins: number };

const ring = (t: Tier) =>
  t === "icono"
    ? "ring-2 ring-[#bf5af2] shadow-[0_0_34px_-6px_rgba(191,90,242,.7)]"
    : t === "oro"
      ? "ring-2 ring-[#ffd60a] shadow-[0_0_26px_-8px_rgba(255,214,10,.6)]"
      : t === "plata"
        ? "ring-2 ring-[#c9d4e2]/70"
        : "ring-1 ring-white/15";

/** Mis personajes: las monedas del álbum, los sobres y los personajes del juego por forma (los que tienes y los que faltan). */
export default function VmCards({ cards, packs, album }: { cards: CardView[]; packs: number; album: Album }) {
  const router = useRouter();
  const [sel, setSel] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [opening, setOpening] = useState<{ n: number; drop: Drop } | null>(null);
  const [pending, start] = useTransition();
  const card = sel ? cards.find((c) => c.id === sel) : null;
  const have = cards.filter((c) => c.have).length;

  function open() {
    setMsg(null);
    start(async () => {
      try {
        const r = await vmOpenPack();
        setOpening((o) => ({ n: (o?.n ?? 0) + 1, drop: r.drop }));
      } catch (e) {
        setMsg((e as Error).message);
      }
    });
  }
  function claim() {
    setMsg(null);
    start(async () => {
      try {
        const r = await vmClaimAlbum();
        sounds.coins();
        setMsg(`+${r.coins} monedas de tu álbum`);
        router.refresh();
      } catch (e) {
        sounds.wrong();
        setMsg((e as Error).message);
      }
    });
  }

  return (
    <div className="space-y-10">
      {opening && (
        <VmPackReveal
          key={opening.n}
          drop={opening.drop}
          onClose={() => {
            setOpening(null);
            router.refresh();
          }}
        />
      )}

      <div className="grid gap-4 md:grid-cols-2">
        {/* Sobres */}
        <button
          type="button"
          onClick={open}
          disabled={pending || packs === 0}
          className="flex items-center justify-between gap-4 rounded-[26px] bg-[linear-gradient(120deg,#1b2a55,#3b1d6e)] p-6 text-left ring-1 ring-white/15 transition enabled:hover:scale-[1.01] enabled:hover:shadow-[0_0_50px_-10px_rgba(123,47,247,.7)] disabled:opacity-70"
        >
          <span>
            <span className="block text-[22px] font-semibold">🎁 {packs === 0 ? "No tienes sobres" : packs === 1 ? "Tienes 1 sobre" : `Tienes ${packs} sobres`}</span>
            <span className="mt-1 block text-[15px] text-white/65">
              {packs === 0 ? "Ganas sobres jugando, aprendiendo y subiendo de nivel." : "Cada sobre trae un personaje del juego. Si ya lo tienes, monedas."}
            </span>
          </span>
          {packs > 0 && <span className="shrink-0 rounded-full vm-white px-6 py-3 text-[16px] font-semibold">Abrir</span>}
        </button>

        {/* El álbum da monedas */}
        <div className="flex items-center justify-between gap-4 rounded-[26px] bg-[linear-gradient(120deg,#3a2a00,#1c1405)] p-6 ring-1 ring-[#ffd60a]/25">
          <span>
            <span className="flex items-center gap-2 text-[22px] font-semibold">
              📗 Tu álbum: <Coin size={20} /> {album.perDay} al día
            </span>
            <span className="mt-1 block text-[15px] text-white/65">
              {album.cards === 0 ? (
                <>Cada curso que acabas te da un cromo para tu álbum, y cada cromo da monedas cada día.</>
              ) : (
                <>
                  {album.cards === 1 ? "1 cromo" : `${album.cards} cromos`} en tu álbum{album.iman ? ` (+${album.iman} % por Imán)` : ""}. Se guardan 3 días.{" "}
                  <Link href="/album" className="underline">
                    Ver álbum
                  </Link>
                </>
              )}
            </span>
          </span>
          {album.coins > 0 && (
            <button type="button" onClick={claim} disabled={pending} className="flex shrink-0 items-center gap-1.5 rounded-full bg-[#ffd60a] px-5 py-3 text-[16px] font-semibold text-black disabled:opacity-50">
              Recoger <Coin size={16} /> {album.coins}
            </button>
          )}
        </div>
      </div>

      {msg && <p className="text-center text-[15px] text-white/80">{msg}</p>}

      <p className="text-[15px] text-white/55">
        Tienes <b className="text-white">{have}</b> de {cards.length}. Cuentan todos: si dos tienen la misma habilidad, cuenta la más fuerte.
      </p>

      {[...TIER_ORDER].reverse().map((t) => {
        const list = cards.filter((c) => c.tier === t);
        if (!list.length) return null;
        const mine = list.filter((c) => c.have).length;
        return (
          <section key={t}>
            <p className="text-[13px] font-medium uppercase tracking-[.2em]" style={{ color: TIERS[t].color }}>
              {TIERS[t].emoji} {TIERS[t].name} · {mine} de {list.length}
            </p>
            <div className="mt-4 grid grid-cols-3 gap-x-3 gap-y-5 sm:grid-cols-5 lg:grid-cols-6">
              {list.map((c) => (
                // El dibujo entero arriba y el nombre debajo (antes iba encima y tapaba los pies).
                <button key={c.id} type="button" onClick={() => setSel(c.id)} className="ps-group group min-w-0 text-left outline-none">
                  <span className={`ps-sel relative block aspect-[3/4] overflow-hidden rounded-[18px] bg-white/[.05] ${c.have ? ring(c.tier) : "ring-1 ring-white/10"}`}>
                    {c.image && <Image src={c.image} alt={c.name} fill sizes="200px" unoptimized className={`object-cover ${c.have ? "" : "opacity-30 grayscale"}`} />}
                    {!c.have && <span className="absolute right-2 top-2 rounded-full bg-black/60 px-2 py-0.5 text-[11px] text-white/70">Te falta</span>}
                  </span>
                  <b className={`mt-2 block truncate text-[14px] leading-tight ${c.have ? "" : "text-white/60"}`}>{c.name}</b>
                  <span style={{ color: c.have ? KIND_COLOR[c.kind] : undefined }} className={`block truncate text-[12.5px] ${c.have ? "" : "text-white/40"}`}>
                    {c.ability}
                  </span>
                </button>
              ))}
            </div>
          </section>
        );
      })}

      {card &&
        createPortal(
          <div className="fixed inset-x-3 bottom-3 z-[60] mx-auto max-w-[560px] rounded-[26px] bg-[#0c1222]/95 p-5 text-white ring-1 ring-white/15 backdrop-blur-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[13px] font-semibold" style={{ color: TIERS[card.tier].color }}>
                  {TIERS[card.tier].emoji} {TIERS[card.tier].name}
                </p>
                <h3 className="mt-0.5 text-[22px] font-semibold">{card.name}</h3>
                <p className="mt-1 text-[15px] text-white/75">
                  <b style={{ color: KIND_COLOR[card.kind] }}>
                    {card.ability} · {KIND_NAME[card.kind]}
                  </b>
                  : {card.text}.
                </p>
                <p className="mt-2 text-[14px] text-white/50">
                  {!card.have
                    ? card.tier === "icono"
                      ? "Te falta. Los Iconos solo salen en sobres, muy de vez en cuando."
                      : "Te falta. Sale en sobres y lo puedes comprar en la tienda."
                    : card.beatenBy
                      ? `Lo tienes, pero ahora cuenta ${card.beatenBy}, que tiene la misma habilidad más fuerte.`
                      : "Lo tienes: su habilidad ya cuenta."}
                </p>
              </div>
              <button type="button" onClick={() => setSel(null)} className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white/10" aria-label="Cerrar">
                ×
              </button>
            </div>
            {!card.have && card.tier !== "icono" && (
              <Link href="/juego/tienda" className="mt-4 inline-block rounded-full vm-white px-5 py-2.5 text-[14px] font-semibold">
                Ir a la tienda
              </Link>
            )}
          </div>,
          document.body,
        )}
    </div>
  );
}
