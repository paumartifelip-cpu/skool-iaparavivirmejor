"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useOptimistic, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { vmOpenPack, vmSetSquad } from "@/lib/core/client-actions";
import { sounds } from "@/lib/core/fx";
import { KIND_COLOR, KIND_EMOJI, KIND_HINT, KIND_NAME, MAX_ACTIVE_CARDS, sentence, TIER_ORDER, TIERS, type AbilityKind, type Tier } from "@/lib/game/vm-rules";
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

const ring = (t: Tier) =>
  t === "oro"
    ? "ring-2 ring-[#ffd60a] shadow-[0_0_30px_-6px_rgba(255,214,10,.65)]"
    : t === "plata"
      ? "ring-2 ring-[#c9d4e2]/70"
      : "ring-1 ring-white/15";

/** Mis personajes: sobres, equipo activo de 3 personajes y colección completa. */
export default function VmCards({ cards, activeIds, packs }: { cards: CardView[]; activeIds: string[]; packs: number }) {
  const router = useRouter();
  const [sel, setSel] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [opening, setOpening] = useState<{ n: number; drop: Drop } | null>(null);
  const [pending, start] = useTransition();
  const [squad, setOptimisticSquad] = useOptimistic(activeIds);

  const byId = new Map(cards.map((c) => [c.id, c]));
  const activeCards = squad.map((id) => byId.get(id)).filter((c): c is CardView => !!c);
  const activeSet = new Set(squad);
  const card = sel ? byId.get(sel) ?? null : null;
  const have = cards.filter((c) => c.have).length;

  useEffect(() => {
    if (!sel) return;
    const key = (e: KeyboardEvent) => e.key === "Escape" && setSel(null);
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [sel]);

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

  function saveSquad(next: string[]) {
    setMsg(null);
    sounds.pop();
    start(async () => {
      setOptimisticSquad(next);
      try {
        await vmSetSquad(next);
        router.refresh();
      } catch (e) {
        sounds.wrong();
        setMsg((e as Error).message);
      }
    });
  }

  function equip(id: string) {
    if (activeSet.has(id) || squad.length >= MAX_ACTIVE_CARDS) return;
    saveSquad([...squad, id]);
  }

  function unequip(id: string) {
    if (!activeSet.has(id)) return;
    saveSquad(squad.filter((x) => x !== id));
  }

  function replace(oldId: string, newId: string) {
    saveSquad(squad.map((x) => (x === oldId ? newId : x)));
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

      {/* Sobres */}
      <div>
        <button
          type="button"
          onClick={open}
          disabled={pending || packs === 0}
          className="flex w-full items-center justify-between gap-4 rounded-[26px] bg-[linear-gradient(120deg,#1b2a55,#3b1d6e)] p-6 text-left ring-1 ring-white/15 transition enabled:hover:scale-[1.01] enabled:hover:shadow-[0_0_50px_-10px_rgba(123,47,247,.7)] disabled:opacity-70"
        >
          <span>
            <span className="block text-[22px] font-semibold">🎁 {packs === 0 ? "No tienes sobres" : packs === 1 ? "Tienes 1 sobre" : `Tienes ${packs} sobres`}</span>
            <span className="mt-1 block text-[15px] text-white/65">
              {packs === 0 ? "Ganas sobres jugando, aprendiendo, con el Huevo misterioso y subiendo de nivel." : "Cada sobre trae un personaje del juego. Si ya lo tienes, va a tu montón de repetidas para Puzles."}
            </span>
          </span>
          {packs > 0 && <span className="shrink-0 rounded-full vm-white px-6 py-3 text-[16px] font-semibold">Abrir</span>}
        </button>
      </div>

      {/* Equipo activo de 3 personajes */}
      <section className="rounded-[28px] bg-white/[.045] p-5 ring-1 ring-white/12 sm:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <p className="text-[12px] font-semibold uppercase tracking-[.2em] text-[#5eb0ff]">Equipo activo</p>
            <h2 className="mt-1 text-[22px] font-semibold tracking-[-0.02em]">
              Tus {MAX_ACTIVE_CARDS} titulares ({activeCards.length}/{MAX_ACTIVE_CARDS})
            </h2>
          </div>
          <p className="text-[13px] text-white/55">Solo cuentan las habilidades de estos {MAX_ACTIVE_CARDS}. Cámbialos cuando quieras.</p>
        </div>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {Array.from({ length: MAX_ACTIVE_CARDS }, (_, idx) => {
            const c = activeCards[idx];
            if (!c) {
              return (
                <div
                  key={`empty-${idx}`}
                  className="flex min-h-[104px] items-center justify-center rounded-[20px] border border-dashed border-white/15 bg-white/[.02] p-4 text-center text-[13px] text-white/45"
                >
                  Hueco {idx + 1} libre · toca un personaje abajo para equiparlo
                </div>
              );
            }
            return (
              <div
                key={c.id}
                className="relative flex items-center gap-3.5 rounded-[20px] bg-white/[.07] p-3 ring-1 ring-white/15"
              >
                <button
                  type="button"
                  onClick={() => setSel(c.id)}
                  className="relative h-20 w-16 shrink-0 overflow-hidden rounded-[14px] bg-white/[.05] ring-1 ring-white/20"
                >
                  {c.image && <Image src={c.image} alt={c.name} fill sizes="80px" unoptimized className="object-cover" />}
                </button>
                <button type="button" onClick={() => setSel(c.id)} className="min-w-0 flex-1 text-left">
                  <span className="block truncate text-[15px] font-semibold text-white">{c.name}</span>
                  <span className="mt-0.5 block truncate text-[12.5px] font-medium" style={{ color: KIND_COLOR[c.kind] }}>
                    {KIND_EMOJI[c.kind]} {c.ability}
                  </span>
                  <span className="mt-0.5 line-clamp-1 block text-[12px] text-white/55">{sentence(c.text)}</span>
                </button>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => unequip(c.id)}
                  title="Quitar del equipo activo"
                  aria-label={`Quitar a ${c.name}`}
                  className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white/10 text-[16px] text-white/75 transition hover:bg-white/20 hover:text-white disabled:opacity-40"
                >
                  ×
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {msg && <p className="text-center text-[15px] text-[#ff6b6b]">{msg}</p>}

      <p className="text-[15px] text-white/55">
        Tienes <b className="text-white">{have}</b> de {cards.length}. Toca cualquier personaje que tengas para equiparlo o cambiarlo por otro titular.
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
              {list.map((c) => {
                const on = activeSet.has(c.id);
                return (
                  <button key={c.id} type="button" onClick={() => setSel(c.id)} className="ps-group group min-w-0 text-left outline-none">
                    <span className={`ps-sel relative block aspect-[3/4] overflow-hidden rounded-[18px] bg-white/[.05] ${c.have ? ring(c.tier) : "ring-1 ring-white/10"}`}>
                      {c.image && <Image src={c.image} alt={c.name} fill sizes="200px" unoptimized className={`object-cover ${c.have ? "" : "opacity-30 grayscale"}`} />}
                      {on && (
                        <span className="absolute left-2 top-2 rounded-full bg-[#30d158] px-2 py-0.5 text-[10.5px] font-bold uppercase tracking-wide text-[#052e16] shadow">
                          ✓ Activo
                        </span>
                      )}
                      {!c.have && <span className="absolute right-2 top-2 rounded-full bg-black/60 px-2 py-0.5 text-[11px] text-white/70">Te falta</span>}
                    </span>
                    <b className={`mt-2 block truncate text-[14px] leading-tight ${c.have ? "" : "text-white/60"}`}>{c.name}</b>
                    <span style={{ color: c.have ? KIND_COLOR[c.kind] : undefined }} className={`block truncate text-[12.5px] ${c.have ? "" : "text-white/40"}`}>
                      {c.ability}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        );
      })}

      {card &&
        createPortal(
          <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm" onClick={() => setSel(null)}>
            <div
              role="dialog"
              aria-modal="true"
              aria-label={card.name}
              onClick={(e) => e.stopPropagation()}
              className="relative max-h-[92dvh] w-full max-w-[760px] overflow-y-auto rounded-[30px] bg-[#0c1222] text-white ring-1 ring-white/15 sm:grid sm:grid-cols-[260px_1fr]"
            >
              <button type="button" onClick={() => setSel(null)} className="absolute right-4 top-4 z-10 grid h-10 w-10 place-items-center rounded-full bg-black/50 text-[22px] leading-none" aria-label="Cerrar">
                ×
              </button>
              <div className="relative mx-auto aspect-[3/4] w-[200px] overflow-hidden rounded-[22px] sm:m-5 sm:w-auto sm:self-start">
                {card.image && <Image src={card.image} alt={card.name} fill sizes="260px" unoptimized className={`object-cover ${card.have ? "" : "opacity-40 grayscale"}`} />}
              </div>
              <div className="p-6 pt-4 sm:pl-2 sm:pt-7">
                <p className="text-[14px] font-semibold" style={{ color: TIERS[card.tier].color }}>
                  {TIERS[card.tier].emoji} {TIERS[card.tier].name}
                </p>
                <h3 className="mt-1 text-[30px] font-semibold leading-tight tracking-[-0.02em]">{card.name}</h3>

                <div className="mt-5 rounded-[22px] p-5" style={{ background: `${KIND_COLOR[card.kind]}1f`, boxShadow: `inset 0 0 0 1.5px ${KIND_COLOR[card.kind]}66` }}>
                  <p className="text-[13px] font-semibold uppercase tracking-[.16em] text-white/60">Su habilidad</p>
                  <p className="mt-1 text-[26px] font-bold leading-tight" style={{ color: KIND_COLOR[card.kind] }}>
                    {KIND_EMOJI[card.kind]} {card.ability}
                  </p>
                  <p className="mt-2 text-[20px] font-medium leading-snug text-white">{sentence(card.text)}</p>
                  <p className="mt-3 text-[15px] text-white/65">
                    <b className="text-white/85">{KIND_NAME[card.kind]}:</b> {KIND_HINT[card.kind]}
                  </p>
                </div>

                {!card.have ? (
                  <>
                    <p className="mt-4 text-[16px] text-white/65">Te falta. Sale en los sobres y lo puedes comprar en la tienda.</p>
                    <Link href="/juego/tienda" className="mt-4 inline-block rounded-full vm-white px-6 py-3 text-[15px] font-semibold">
                      Ir a la tienda
                    </Link>
                  </>
                ) : activeSet.has(card.id) ? (
                  <div className="mt-5 space-y-3">
                    <p className="text-[15px] text-[#30d158]">
                      {card.beatenBy
                        ? `Está en tu equipo activo, pero también llevas a ${card.beatenBy} con la misma habilidad más fuerte.`
                        : "✓ Equipado en tu equipo activo: su habilidad está contando ahora."}
                    </p>
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => unequip(card.id)}
                      className="rounded-full bg-white/10 px-6 py-3 text-[15px] font-semibold text-white transition hover:bg-white/20 disabled:opacity-50"
                    >
                      Quitar del equipo activo
                    </button>
                  </div>
                ) : squad.length < MAX_ACTIVE_CARDS ? (
                  <div className="mt-5">
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => equip(card.id)}
                      className="vm-white rounded-full px-6 py-3 text-[15px] font-semibold disabled:opacity-50"
                    >
                      Equipar en mi equipo ({squad.length}/{MAX_ACTIVE_CARDS})
                    </button>
                  </div>
                ) : (
                  <div className="mt-5 space-y-2.5">
                    <p className="text-[14px] text-white/70">Tu equipo activo está lleno ({MAX_ACTIVE_CARDS}/{MAX_ACTIVE_CARDS}). Elige a quién sustituir:</p>
                    <div className="flex flex-wrap gap-2">
                      {activeCards.map((a) => (
                        <button
                          key={a.id}
                          type="button"
                          disabled={pending}
                          onClick={() => replace(a.id, card.id)}
                          className="rounded-full bg-white/12 px-4 py-2 text-[14px] font-semibold text-white ring-1 ring-white/15 transition hover:bg-white hover:text-[#070a17] disabled:opacity-50"
                        >
                          Cambiar por {a.name}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
