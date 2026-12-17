"use client";

/**
 * El álbum: «Vitrina y próximo cromo» (la propuesta C, elegida por Pau el 17-12-2026).
 * Arriba tu próximo cromo con «Seguir el curso»; tus cromos de pie en estantes; los que faltan, por número.
 * Lo que tienes y lo que te falta se distingue por forma (cromo a color frente a hueco de borde
 * discontinuo con el número), no solo por el color: Pau es daltónico.
 */

import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import Bola from "@/components/ui/Bola";
import Cromo from "@/components/rewards/Cromo";
import { useMobile } from "@/lib/core/use-mobile";
import type { AlbumItem } from "@/components/rewards/AlbumView";

const NARANJA = "#ff6a1a";
const btnNaranja =
  "inline-flex min-h-[52px] items-center justify-center gap-2 rounded-full bg-[#ff6a1a] px-6 text-[17px] font-semibold text-[white] transition active:scale-[.98] hover:brightness-105";
const btnGris =
  "inline-flex min-h-[52px] items-center justify-center gap-2 rounded-full bg-[white] px-6 text-[17px] font-semibold text-ink ring-1 ring-black/10 transition active:scale-[.98] disabled:opacity-35";

const tieneloCard = (c: AlbumItem) => ({ ...c, level: c.level ?? undefined, subtitle: c.unlocked_id ? (c.course_title ?? "Cromo especial") : c.course_title });

/** El cromo que tienes más cerca de conseguir. */
function proximos(cards: AlbumItem[]) {
  return cards
    .filter((c) => !c.unlocked_id && c.course_id && c.total > 0)
    .sort((a, b) => b.done / b.total - a.done / a.total || a.total - a.done - (b.total - b.done));
}

/** Barra de progreso naranja, gruesa (se lee por longitud, no por color). */
function Barra({ have, total, h = "h-3" }: { have: number; total: number; h?: string }) {
  return (
    <div className={`${h} overflow-hidden rounded-full bg-black/[.07]`}>
      <div className="h-full rounded-full" style={{ width: `${total ? Math.max(3, (have / total) * 100) : 0}%`, background: NARANJA }} />
    </div>
  );
}

function Pegado({ c, onOpen }: { c: AlbumItem; onOpen: () => void }) {
  return (
    <button onClick={onOpen} className="block w-full rounded-[18px] text-left transition active:scale-[.97]">
      <Cromo size="sm" card={tieneloCard(c)} />
    </button>
  );
}

/** Cabecera común: título, cuántos tienes y la barra. */
function Cabecera({ cards, isMe, ownerName, isAdmin }: { cards: AlbumItem[]; isMe: boolean; ownerName: string; isAdmin: boolean }) {
  const have = cards.filter((c) => c.unlocked_id).length;
  return (
    <section className="rounded-[28px] bg-[white] p-5 sm:p-7">
      <div className="flex items-center gap-3.5">
        <Bola name="album" size={52} />
        <div className="min-w-0 flex-1">
          <h1 className="text-[26px] font-bold leading-tight tracking-[-0.02em] sm:text-[34px]">{isMe ? "Mi álbum" : `Álbum de ${ownerName}`}</h1>
          <p className="text-[17px] text-ink-2">
            <b className="tabular-nums text-ink">{have}</b> de <span className="tabular-nums">{cards.length}</span> cromos
          </p>
        </div>
        {isAdmin && (
          <Link href="/album/gestionar" className="hidden min-h-11 items-center rounded-full bg-black/[.05] px-4 text-[14px] font-medium sm:flex">
            Cromos especiales
          </Link>
        )}
      </div>
      <div className="mt-4">
        <Barra have={have} total={cards.length} />
      </div>
    </section>
  );
}

type P = {
  cards: AlbumItem[];
  isMe: boolean;
  isAdmin: boolean;
  ownerName: string;
  crew: ReactNode;
  onOpen: (c: AlbumItem) => void;
};

export default function AlbumVitrina(p: P) {
  return (
    <div className="space-y-4 sm:space-y-6">
      <Cabecera cards={p.cards} isMe={p.isMe} ownerName={p.ownerName} isAdmin={p.isAdmin} />
      {p.crew}
      <Vitrina {...p} />
    </div>
  );
}

function Vitrina({ cards, isMe, onOpen }: P) {
  const mobile = useMobile();
  const next = useMemo(() => proximos(cards), [cards]);
  const top = next[0];
  const mine = cards.filter((c) => c.unlocked_id);
  const faltan = cards.filter((c) => !c.unlocked_id);
  const filas: AlbumItem[][] = [];
  const porFila = mobile ? 3 : 5;
  for (let k = 0; k < mine.length; k += porFila) filas.push(mine.slice(k, k + porFila));
  const [todos, setTodos] = useState(false);
  const verFaltan = todos ? faltan : faltan.slice(0, 24);

  return (
    <section className="space-y-4 sm:space-y-6">
      {/* Tu próximo cromo */}
      {top && (
        <div className="rounded-[28px] bg-[white] p-5 sm:p-7">
          <p className="text-[15px] font-semibold uppercase tracking-[.12em]" style={{ color: NARANJA }}>{isMe ? "Tu próximo cromo" : "Su próximo cromo"}</p>
          <div className="mt-3 flex items-center gap-4">
            <button onClick={() => onOpen(top)} className="w-[108px] shrink-0 sm:w-[150px]">
              <Cromo size="sm" locked card={tieneloCard(top)} />
            </button>
            <div className="min-w-0 flex-1">
              <h2 className="line-clamp-3 text-[20px] font-bold leading-tight sm:text-[26px]">{top.course_title}</h2>
              <p className="mt-2 text-[16px] text-ink-2">
                {top.total - top.done === 1 ? "Te falta 1 lección" : `Te faltan ${top.total - top.done} lecciones`}
              </p>
              <div className="mt-2"><Barra have={top.done} total={top.total} /></div>
            </div>
          </div>
          {isMe && top.course_id && (
            <Link href={`/classroom/${top.course_id}`} className={`${btnNaranja} mt-5 w-full sm:w-auto`}>
              Seguir el curso
            </Link>
          )}
          {next.length > 1 && (
            <ul className="mt-5 divide-y divide-black/[.06] border-t border-black/[.06]">
              {next.slice(1, 3).map((c) => (
                <li key={c.id}>
                  <button onClick={() => onOpen(c)} className="flex min-h-[60px] w-full items-center gap-3 py-2 text-left">
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-[12px] border-2 border-dashed border-[#b8b8c0] text-[16px] font-bold tabular-nums text-[#6e6e73]">{c.number}</span>
                    <span className="min-w-0 flex-1">
                      <span className="line-clamp-1 text-[16px] font-medium">{c.course_title}</span>
                      <span className="mt-1 block"><Barra have={c.done} total={c.total} h="h-1.5" /></span>
                    </span>
                    <span className="shrink-0 text-[15px] tabular-nums text-ink-2">{c.done}/{c.total}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* La vitrina: tus cromos de pie en sus estantes */}
      <div className="rounded-[28px] bg-[white] p-5 sm:p-7">
        <h2 className="text-[20px] font-bold">
          {isMe ? "Mi vitrina" : "Su vitrina"} <span className="font-normal text-mute">{mine.length}</span>
        </h2>
        {mine.length === 0 ? (
          <div className="mt-4 flex items-center gap-3 rounded-[20px] bg-[#f2f2f6] p-4 text-[16px] text-ink-2">
            <Bola name="o-sobre" size={44} />
            Acaba un curso y su cromo aparecerá aquí.
          </div>
        ) : (
          <div className="mt-4 space-y-5">
            {filas.map((fila, k) => (
              <div key={k}>
                <div className="grid grid-cols-3 gap-3 px-1 sm:grid-cols-5 sm:gap-6 sm:px-6">
                  {fila.map((c) => <Pegado key={c.id} c={c} onOpen={() => onOpen(c)} />)}
                </div>
                {/* El estante */}
                <div className="-mt-2 h-4 rounded-[8px] bg-[linear-gradient(#ececf0,#dcdce2)] shadow-[0_8px_14px_-8px_rgba(0,0,0,.35)]" />
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Los que faltan: solo su número */}
      {faltan.length > 0 && (
        <div className="rounded-[28px] bg-[white] p-5 sm:p-7">
          <h2 className="text-[20px] font-bold">
            {isMe ? "Me faltan" : "Le faltan"} <span className="font-normal text-mute">{faltan.length}</span>
          </h2>
          <div className="mt-4 grid grid-cols-5 gap-2 sm:grid-cols-10 lg:grid-cols-12">
            {verFaltan.map((c) => (
              <button
                key={c.id}
                onClick={() => onOpen(c)}
                className="grid aspect-square min-h-11 place-items-center rounded-[12px] border-2 border-dashed border-[#b8b8c0] text-[16px] font-bold tabular-nums text-[#6e6e73] active:scale-95"
                aria-label={`Cromo ${c.number}: ${c.course_title ?? "especial"}`}
              >
                {c.number}
              </button>
            ))}
          </div>
          {faltan.length > 24 && !todos && (
            <button onClick={() => setTodos(true)} className={`${btnGris} mt-4 w-full`}>Ver los {faltan.length}</button>
          )}
        </div>
      )}
    </section>
  );
}

/* ───────────────────── D · Un cromo cada vez, deslizable ───────────────────── */
