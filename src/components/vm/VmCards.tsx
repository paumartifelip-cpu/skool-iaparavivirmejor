"use client";

import Image from "next/image";
import Coin from "@/components/rewards/coins/Coin";
import { useRouter } from "next/navigation";
import { useState, useTransition, type ReactNode } from "react";
import { DndContext, DragOverlay, pointerWithin, MouseSensor, TouchSensor, KeyboardSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { createPortal } from "react-dom";
import { vmBuyCopy, vmGift, vmOpenPack, vmSaveFive, vmSell, vmUpgrade } from "@/lib/core/client-actions";
import { sounds } from "@/lib/core/fx";
import { LEVEL_COST, MAX_LEVEL } from "@/lib/rewards/card-levels";
import { FIVE, KIND_COLOR, SELL_PRICE, STAGES, stageLabel, stageOf, type AbilityKind } from "@/lib/game/vm-rules";
import VmPackReveal, { type Drop } from "./VmPackReveal";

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
  kind: AbilityKind | null;
};
type Locked = { id: string; name: string; image: string | null; version: string; course: string | null };
type Mate = { id: string; name: string };

const KIND = KIND_COLOR;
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
  const [opening, setOpening] = useState<{ n: number; drop: Drop } | null>(null);
  const [giftTo, setGiftTo] = useState("");
  const [pending, start] = useTransition();
  const [dragging, setDragging] = useState<string | null>(null);
  const [saveErr, setSaveErr] = useState<string | null>(null);
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 8 } }),
    useSensor(KeyboardSensor),
  );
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
  /** Cambia tus 5 y se guarda solo (si falla, vuelve a como estaba). */
  function commit(next: string[]) {
    const prev = five;
    if (JSON.stringify(next) === JSON.stringify(prev)) return;
    setFive(next);
    setSaveErr(null);
    start(async () => {
      try {
        await vmSaveFive(next);
        router.refresh();
      } catch (e) {
        setFive(prev);
        setSaveErr((e as Error).message);
      }
    });
  }
  function toggleFive(id: string) {
    if (five.includes(id)) commit(five.filter((x) => x !== id));
    else if (five.length < FIVE) commit([...five, id]);
    else setSaveErr("Tus 5 están llenos: arrastra el personaje encima del que quieras cambiar.");
  }
  function onDragEnd(e: DragEndEvent) {
    setDragging(null);
    const id = String(e.active.data.current?.id ?? "");
    const fromSlot = e.active.data.current?.slot as number | undefined;
    const over = e.over ? String(e.over.id) : null;
    if (!id) return;
    if (!over || !over.startsWith("slot:")) {
      // Sacar un personaje de tus 5 arrastrándolo fuera
      if (fromSlot !== undefined) commit(five.filter((x) => x !== id));
      return;
    }
    const to = Number(over.slice(5));
    const next = [...five];
    const at = next.indexOf(id);
    if (to >= next.length) {
      if (at >= 0) next.splice(at, 1);
      next.push(id);
    } else if (at >= 0) {
      [next[at], next[to]] = [next[to], next[at]];
    } else {
      next[to] = id;
    }
    commit(next.slice(0, FIVE));
    sounds.coins();
  }
  function open() {
    start(async () => {
      try {
        const r = await vmOpenPack();
        setOpening((o) => ({ n: (o?.n ?? 0) + 1, drop: r.drop }));
      } catch (e) {
        setMsg((e as Error).message);
      }
    });
  }

  return (
    <div className="space-y-12">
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

      {packs > 0 && (
        <button
          type="button"
          onClick={open}
          disabled={pending}
          className="flex w-full items-center justify-between rounded-[26px] bg-[linear-gradient(120deg,#1b2a55,#3b1d6e)] p-6 text-left ring-1 ring-white/15 transition hover:scale-[1.01] hover:shadow-[0_0_50px_-10px_rgba(123,47,247,.7)]"
        >
          <span>
            <span className="block text-[22px] font-semibold">🎁 Tienes {packs === 1 ? "1 sobre" : `${packs} sobres`}</span>
            <span className="mt-1 block text-[15px] text-white/65">Puede salir un Oro o, con mucha suerte, un Icono de cualquier personaje.</span>
          </span>
          <span className="rounded-full vm-white px-6 py-3 text-[16px] font-semibold">Abrir</span>
        </button>
      )}

      <DndContext id="vm-five" sensors={sensors} collisionDetection={pointerWithin} onDragStart={(e) => setDragging(String(e.active.data.current?.id ?? ""))} onDragEnd={onDragEnd} onDragCancel={() => setDragging(null)}>
        <section className="sticky top-[110px] z-20 -mx-3 rounded-[26px] px-3 pb-3 pt-2 backdrop-blur-xl [background:rgba(8,12,24,.72)]">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="text-[13px] font-medium uppercase tracking-[.2em] text-white/45">Tus 5 {pending && <span className="normal-case tracking-normal text-white/40">· guardando…</span>}</p>
              <p className="mt-1 text-[15px] text-white/60">
                Arrastra tus personajes a estos huecos. Solo cuentan las habilidades de los 5 que llevas puestos.
              </p>
            </div>
          </div>
          <div className="mt-3 grid max-w-[680px] grid-cols-5 gap-2.5 sm:gap-3">
            {Array.from({ length: FIVE }, (_, i) => cards.find((c) => c.id === five[i])).map((c, i) => (
              <Slot key={i} i={i} active={!!dragging}>
                {c ? (
                  <Drag id={c.id} slot={i}>
                    <Face c={c} sub={c.abilityName} subColor={c.kind ? KIND[c.kind] : undefined} />
                  </Drag>
                ) : (
                  <span className="absolute inset-0 grid place-items-center text-center text-[13px] text-white/35">
                    <span>
                      <span className="block text-[28px] leading-none">+</span>
                      {i + 1}
                    </span>
                  </span>
                )}
              </Slot>
            ))}
          </div>
          {saveErr && <p className="mt-2 text-center text-[14px] text-[#ff9f0a]">{saveErr}</p>}
        </section>

        {msg && <p className="text-center text-[15px] text-white/80">{msg}</p>}

        <section>
          <p className="text-[13px] font-medium uppercase tracking-[.2em] text-white/45">Tu colección · {cards.length}</p>
          <div className="mt-4 grid grid-cols-3 gap-3 sm:grid-cols-5 lg:grid-cols-6">
            {cards.map((c) => (
              <div key={c.id} className={`relative aspect-[3/4] ${sel === c.id ? "rounded-[18px] outline outline-2 outline-offset-4 outline-white" : ""}`}>
                <Drag id={c.id} onTap={() => setSel(c.id === sel ? null : c.id)}>
                  <Face c={c} sub={`${stageLabel(c.level)}${c.copies > 0 ? ` · ${c.copies} rep.` : ""}`} dim={five.includes(c.id)} />
                  {five.includes(c.id) && <span className="absolute right-2 top-2 grid h-6 w-6 place-items-center rounded-full vm-white text-[12px] font-bold">✓</span>}
                </Drag>
              </div>
            ))}
          </div>
        </section>

        {dragging &&
          createPortal(
        <DragOverlay dropAnimation={null} zIndex={80}>
          {dragging &&
            (() => {
              const c = cards.find((x) => x.id === dragging);
              return c ? (
                <div className="relative aspect-[3/4] h-full w-full rotate-3 scale-105 cursor-grabbing shadow-[0_20px_60px_rgba(0,0,0,.6)]">
                  <Face c={c} sub={c.abilityName} subColor={c.kind ? KIND[c.kind] : undefined} />
                </div>
              ) : null;
            })()}
        </DragOverlay>,
            document.body,
          )}
      </DndContext>

      {card &&
        createPortal(
        <div className="fixed inset-x-3 bottom-3 z-[60] text-white mx-auto max-w-[560px] rounded-[26px] bg-[#0c1222]/95 p-5 ring-1 ring-white/15 backdrop-blur-xl">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-[22px] font-semibold">
                {card.name}
                {stageOf(card.level) > 0 && <span className="ml-2 text-[14px]">{stageLabel(card.level)}</span>}
              </h3>
              <p className="mt-1 text-[15px] text-white/70">
                <span style={{ color: card.kind ? KIND[card.kind] : undefined }}>{card.abilityName}</span>
                {card.text ? `: ${card.text}` : ""}
              </p>
              <div className="mt-2 flex items-center gap-1.5 text-[13px] font-semibold">
                {STAGES.map((st, i) => (
                  <span key={st.name} className="flex items-center gap-1.5">
                    {i > 0 && <span className="text-white/30">→</span>}
                    <span
                      className={`rounded-full px-2.5 py-1 ${i === stageOf(card.level) ? "text-black" : i < stageOf(card.level) ? "bg-white/15 text-white/70" : "bg-white/[.06] text-white/40"}`}
                      style={i === stageOf(card.level) ? { background: st.color } : undefined}
                    >
                      {st.emoji} {st.name}
                    </span>
                  </span>
                ))}
              </div>
              <p className="mt-1.5 text-[14px] text-white/50">
                {card.copies} {card.copies === 1 ? "copia repetida" : "copias repetidas"}
                {stageOf(card.level) === 0 ? " · Junta copias repetidas para subirlo a Oro" : ""}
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
                onClick={() => run(() => vmUpgrade(card.id), stageOf(card.level + 1) > stageOf(card.level) ? `¡Ya es ${STAGES[stageOf(card.level + 1)].name}!` : "¡Un paso más en su escalera!")}
                className="rounded-full vm-white px-4 py-2.5 text-[14px] font-semibold disabled:bg-white/20 disabled:text-white/50"
              >
                {stageOf(card.level + 1) > stageOf(card.level) ? `Subir a ${STAGES[stageOf(card.level + 1)].name}` : `Acercar a ${STAGES[stageOf(card.level) + 1].name}`} · {LEVEL_COST[card.level].copies} copias + <Coin /> {LEVEL_COST[card.level].coins}
              </button>
            )}
            {shop && card.copies > 0 && card.version !== "leyenda" && (
              <button type="button" disabled={pending} onClick={() => run(() => vmSell(card.id), "Vendida")} className="rounded-full bg-white/10 px-4 py-2.5 text-[14px] font-medium hover:bg-white/20">
                Vender una repetida · +<Coin /> {SELL_PRICE[card.rarity] ?? 5}
              </button>
            )}
            {shop && (
              <button
                type="button"
                disabled={pending || coins < (buyPrice[card.rarity] ?? 20)}
                onClick={() => run(() => vmBuyCopy(card.id), "Copia comprada")}
                className="rounded-full bg-white/10 px-4 py-2.5 text-[14px] font-medium hover:bg-white/20 disabled:opacity-40"
              >
                Comprar una copia · <Coin /> {buyPrice[card.rarity] ?? 20}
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
        </div>,
          document.body,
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

/** La cara de un personaje (imagen, nombre y una línea debajo). */
function Face({ c, sub, subColor, dim }: { c: CardView; sub: string | null; subColor?: string; dim?: boolean }) {
  return (
    <span className={`absolute inset-0 overflow-hidden rounded-[18px] bg-white/[.05] ${ring(c.version)}`}>
      {c.image && <Image src={c.image} alt={c.name} fill sizes="200px" unoptimized draggable={false} className={`object-cover ${dim ? "opacity-45" : ""}`} />}
      <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 to-transparent p-2 pt-8 text-left text-[12px] leading-tight">
        <b className="block truncate text-[13px]">{c.name}</b>
        <span className="text-white/65" style={subColor ? { color: subColor } : undefined}>
          {sub}
        </span>
      </span>
    </span>
  );
}

/** Un personaje que se puede arrastrar (y tocar para ver sus opciones). */
function Drag({ id, slot, onTap, children }: { id: string; slot?: number; onTap?: () => void; children: ReactNode }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: slot === undefined ? `card:${id}` : `in:${id}`, data: { id, slot } });
  return (
    <button
      ref={setNodeRef}
      type="button"
      onClick={onTap}
      {...attributes}
      {...listeners}
      className={`ps-sel absolute inset-0 cursor-grab touch-manipulation select-none rounded-[18px] active:cursor-grabbing ${isDragging ? "opacity-30" : ""}`}
    >
      {children}
    </button>
  );
}

/** Un hueco de tus 5: se ilumina al pasar un personaje por encima. */
function Slot({ i, active, children }: { i: number; active: boolean; children: ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id: `slot:${i}` });
  return (
    <div
      ref={setNodeRef}
      className={`relative aspect-[3/4] rounded-[18px] transition duration-200 ${
        isOver ? "scale-[1.04] bg-white/15 ring-2 ring-white" : active ? "bg-white/[.07] ring-2 ring-dashed ring-white/40" : "bg-white/[.04] ring-1 ring-white/10"
      }`}
    >
      {children}
    </div>
  );
}
