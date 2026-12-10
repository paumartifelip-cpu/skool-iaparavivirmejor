"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition, type DragEvent } from "react";
import { createPortal } from "react-dom";
import { vmSetSquad } from "@/lib/core/client-actions";
import { sounds } from "@/lib/core/fx";
import { KIND_COLOR, KIND_EMOJI, KIND_HINT, KIND_NAME, MAX_ACTIVE_CARDS, sentence, TIER_ORDER, TIERS, type AbilityKind, type Tier } from "@/lib/game/vm-rules";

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

type DragItem = { id: string; from: "slot" | "bench"; slotIndex?: number };

const ring = (t: Tier) =>
  t === "oro"
    ? "ring-2 ring-[#ffd60a] shadow-[0_0_30px_-6px_rgba(255,214,10,.65)]"
    : t === "plata"
      ? "ring-2 ring-[#c9d4e2]/70"
      : "ring-1 ring-white/15";

const POS = "50% 14%";

/** Mis personajes: equipo activo de 3 titulares (grandes y con drag & drop) y colección completa. */
export default function VmCards({ cards, activeIds }: { cards: CardView[]; activeIds: string[] }) {
  const router = useRouter();
  const [sel, setSel] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [squad, setSquad] = useState<string[]>(activeIds);

  // Estado de drag & drop
  const [drag, setDrag] = useState<DragItem | null>(null);
  const [overSlot, setOverSlot] = useState<number | null>(null);
  const [overBench, setOverBench] = useState(false);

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

  function saveSquad(next: string[]) {
    const prev = squad;
    setMsg(null);
    setSquad(next);
    sounds.pop();
    start(async () => {
      try {
        const res = await vmSetSquad(next);
        setSquad(res.active);
        router.refresh();
      } catch (e) {
        setSquad(prev);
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

  function clearDrag() {
    setDrag(null);
    setOverSlot(null);
    setOverBench(false);
  }

  function startDrag(e: DragEvent, item: DragItem) {
    if (pending) {
      e.preventDefault();
      return;
    }
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", item.id);
    setDrag(item);
  }

  function dropOnSlot(e: DragEvent, targetIdx: number) {
    e.preventDefault();
    const id = drag?.id || e.dataTransfer.getData("text/plain");
    clearDrag();
    if (!id || pending) return;
    const c = byId.get(id);
    if (!c?.have) return;

    const existingIdx = squad.indexOf(id);
    const targetId = squad[targetIdx];

    if (existingIdx !== -1) {
      // Reordenar entre huecos activos
      if (existingIdx === targetIdx) return;
      const next = [...squad];
      if (targetId) {
        next[existingIdx] = targetId;
        next[targetIdx] = id;
      } else {
        next.splice(existingIdx, 1);
        next.push(id);
      }
      saveSquad(next);
      return;
    }

    // Viene de la colección: si el hueco está ocupado lo sustituye; si está libre lo añade
    if (targetId) {
      const next = [...squad];
      next[targetIdx] = id;
      saveSquad(next);
    } else if (squad.length < MAX_ACTIVE_CARDS) {
      saveSquad([...squad, id]);
    }
  }

  function dropOnBench(e: DragEvent) {
    e.preventDefault();
    const id = drag?.id || e.dataTransfer.getData("text/plain");
    const wasSlot = drag?.from === "slot" || (id ? activeSet.has(id) : false);
    clearDrag();
    if (!id || !wasSlot || pending) return;
    unequip(id);
  }

  return (
    <div className="space-y-10">
      {/* Equipo activo de 3 personajes (grandes + drag & drop) */}
      <section className="rounded-[30px] bg-white/[.045] p-5 ring-1 ring-white/12 sm:p-7">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <p className="text-[12px] font-semibold uppercase tracking-[.2em] text-[#5eb0ff]">Equipo activo</p>
            <h2 className="mt-1 text-[24px] font-semibold tracking-[-0.02em]">
              Tus {MAX_ACTIVE_CARDS} titulares ({activeCards.length}/{MAX_ACTIVE_CARDS})
            </h2>
          </div>
          <p className="text-[13.5px] text-white/60">
            Arrastra un personaje aquí para equiparlo, o sácalo fuera para quitarlo.
          </p>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-3">
          {Array.from({ length: MAX_ACTIVE_CARDS }, (_, idx) => {
            const c = activeCards[idx];
            const isOver = overSlot === idx;
            const isDraggingThis = drag?.id === c?.id && drag?.from === "slot";

            if (!c) {
              return (
                <div
                  key={`empty-${idx}`}
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.dataTransfer.dropEffect = "move";
                    if (overSlot !== idx) setOverSlot(idx);
                  }}
                  onDragLeave={(e) => {
                    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOverSlot((s) => (s === idx ? null : s));
                  }}
                  onDrop={(e) => dropOnSlot(e, idx)}
                  className={`flex min-h-[280px] flex-col items-center justify-center rounded-[26px] border-2 border-dashed p-6 text-center transition duration-200 sm:min-h-[340px] ${
                    isOver
                      ? "scale-[1.02] border-[#0a72ef] bg-[#0a72ef]/20 text-white shadow-[0_0_40px_-8px_rgba(10,114,239,.75)]"
                      : drag?.from === "bench"
                        ? "border-[#5eb0ff]/60 bg-[#0a72ef]/10 text-white/85"
                        : "border-white/15 bg-white/[.02] text-white/45"
                  }`}
                >
                  <span className="grid h-14 w-14 place-items-center rounded-full bg-white/[.06] text-[24px] ring-1 ring-white/10">
                    {isOver ? "✨" : "+"}
                  </span>
                  <span className="mt-3 text-[16px] font-semibold text-white/80">Titular {idx + 1} libre</span>
                  <span className="mt-1 max-w-[200px] text-[13px] text-white/50">
                    {isOver ? "Suelta aquí para equiparlo" : "Arrastra un personaje desde abajo o tócalo"}
                  </span>
                </div>
              );
            }

            return (
              <div
                key={c.id}
                draggable={!pending}
                onDragStart={(e) => startDrag(e, { id: c.id, from: "slot", slotIndex: idx })}
                onDragEnd={clearDrag}
                onDragOver={(e) => {
                  e.preventDefault();
                  e.dataTransfer.dropEffect = "move";
                  if (overSlot !== idx) setOverSlot(idx);
                }}
                onDragLeave={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOverSlot((s) => (s === idx ? null : s));
                }}
                onDrop={(e) => dropOnSlot(e, idx)}
                className={`group relative flex cursor-grab flex-col overflow-hidden rounded-[26px] bg-white/[.06] p-3.5 transition duration-200 active:cursor-grabbing ${ring(c.tier)} ${
                  isOver
                    ? "scale-[1.02] bg-[#0a72ef]/20 ring-2 ring-[#0a72ef] shadow-[0_0_40px_-8px_rgba(10,114,239,.8)]"
                    : drag && !isDraggingThis
                      ? "ring-2 ring-[#5eb0ff]/45"
                      : ""
                } ${isDraggingThis ? "scale-95 opacity-45" : ""}`}
              >
                {/* Retrato grande del titular */}
                <div className="relative aspect-[3/4] w-full overflow-hidden rounded-[20px] bg-white/[.05]">
                  <button
                    type="button"
                    onClick={() => setSel(c.id)}
                    className="block h-full w-full text-left outline-none"
                    aria-label={`Ver detalles de ${c.name}`}
                  >
                    {c.image && (
                      <Image
                        src={c.image}
                        alt={c.name}
                        fill
                        sizes="(max-width: 640px) 90vw, 320px"
                        unoptimized
                        draggable={false}
                        className="object-cover transition duration-500 group-hover:scale-105"
                        style={{ objectPosition: POS }}
                      />
                    )}
                    <span className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
                  </button>

                  <span className="pointer-events-none absolute left-2.5 top-2.5 rounded-full bg-black/65 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-white/90 backdrop-blur-sm ring-1 ring-white/15">
                    Titular {idx + 1}
                  </span>

                  <button
                    type="button"
                    disabled={pending}
                    onClick={(e) => {
                      e.stopPropagation();
                      unequip(c.id);
                    }}
                    title="Quitar del equipo activo"
                    aria-label={`Quitar a ${c.name}`}
                    className="absolute right-2.5 top-2.5 grid h-8 w-8 place-items-center rounded-full bg-black/65 text-[18px] leading-none text-white/85 backdrop-blur-sm ring-1 ring-white/20 transition hover:bg-[#ff453a] hover:text-white disabled:opacity-40"
                  >
                    ×
                  </button>

                  {isOver && drag && drag.id !== c.id && (
                    <span className="pointer-events-none absolute inset-0 grid place-items-center bg-[#0a72ef]/45 text-[15px] font-bold text-white backdrop-blur-[2px]">
                      {drag.from === "slot" ? "⇄ Intercambiar" : "⇄ Sustituir"}
                    </span>
                  )}
                </div>

                {/* Datos del titular */}
                <button type="button" onClick={() => setSel(c.id)} className="mt-3.5 min-w-0 px-1 text-left outline-none">
                  <span className="flex items-center justify-between gap-2">
                    <span className="truncate text-[18px] font-semibold leading-tight text-white">{c.name}</span>
                    <span className="shrink-0 text-[12px] font-semibold" style={{ color: TIERS[c.tier].color }}>
                      {TIERS[c.tier].emoji}
                    </span>
                  </span>
                  <span className="mt-1 block truncate text-[13.5px] font-semibold" style={{ color: KIND_COLOR[c.kind] }}>
                    {KIND_EMOJI[c.kind]} {c.ability}
                  </span>
                  <span className="mt-1 line-clamp-2 block text-[12.5px] leading-snug text-white/60">{sentence(c.text)}</span>
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {msg && <p className="text-center text-[15px] text-[#ff6b6b]">{msg}</p>}

      {/* Zona de colección (también acepta soltar aquí un titular para quitarlo) */}
      <div
        onDragOver={(e) => {
          if (drag?.from !== "slot") return;
          e.preventDefault();
          e.dataTransfer.dropEffect = "move";
          if (!overBench) setOverBench(true);
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOverBench(false);
        }}
        onDrop={dropOnBench}
        className={`space-y-8 rounded-[28px] transition duration-200 ${
          drag?.from === "slot"
            ? overBench
              ? "bg-[#ff453a]/12 p-5 ring-2 ring-[#ff453a]/70"
              : "bg-white/[.03] p-5 ring-2 ring-dashed ring-white/25"
            : ""
        }`}
      >
        {drag?.from === "slot" ? (
          <div
            className={`rounded-[18px] border border-dashed px-4 py-3 text-center text-[15px] font-semibold transition ${
              overBench ? "border-[#ff453a] bg-[#ff453a]/20 text-white" : "border-white/25 bg-white/[.04] text-white/75"
            }`}
          >
            {overBench ? "Suelta ahora para quitarlo del equipo activo" : "↓ Suelta aquí abajo para quitarlo del equipo activo"}
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2 text-[15px] text-white/55">
            <p>
              Tienes <b className="text-white">{have}</b> de {cards.length}. Arrastra cualquiera que tengas al equipo activo o tócalo para ver su habilidad.
            </p>
            <Link href="/juego/tienda" className="text-[14px] font-medium text-[#5eb0ff] hover:underline">
              Abrir sobres en Tienda →
            </Link>
          </div>
        )}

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
                  const canDrag = c.have && !pending;
                  const isDraggingThis = drag?.id === c.id && drag?.from === "bench";
                  return (
                    <button
                      key={c.id}
                      type="button"
                      draggable={canDrag}
                      onDragStart={(e) => canDrag && startDrag(e, { id: c.id, from: "bench" })}
                      onDragEnd={clearDrag}
                      onClick={() => setSel(c.id)}
                      className={`ps-group group min-w-0 text-left outline-none transition ${canDrag ? "cursor-grab active:cursor-grabbing" : ""} ${
                        isDraggingThis ? "scale-95 opacity-45" : ""
                      }`}
                    >
                      <span className={`ps-sel relative block aspect-[3/4] overflow-hidden rounded-[18px] bg-white/[.05] ${c.have ? ring(c.tier) : "ring-1 ring-white/10"}`}>
                        {c.image && (
                          <Image
                            src={c.image}
                            alt={c.name}
                            fill
                            sizes="200px"
                            unoptimized
                            draggable={false}
                            className={`object-cover ${c.have ? "" : "opacity-30 grayscale"}`}
                            style={{ objectPosition: POS }}
                          />
                        )}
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
      </div>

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
