"use client";

import Coin from "@/components/rewards/coins/Coin";
import { ALBUM_MAX_DAYS } from "@/lib/game/vm-rules";

type Builder = { id: string; name: string; image: string | null; focus: number; holo: boolean; owned: boolean };

/**
 * La obra del álbum: los personajes de tus cromos construyen la Escuela.
 * Cada cromo del álbum es una ventana del edificio; las que tienes ya están hechas (con su personaje dentro)
 * y la siguiente está en obras. La obra es la que da las monedas del álbum cada día (las mismas de siempre:
 * según las lecciones de cada curso, el doble con el cromo dorado; se guardan unos días y se recogen aquí).
 */
export default function AlbumBuild({
  builders,
  isMe,
  ownerName,
  coins,
  claiming,
  claimMsg,
  onClaim,
}: {
  builders: Builder[];
  isMe: boolean;
  ownerName: string;
  coins: { cards: number; perDay: number; iman: number; days: number; coins: number } | null;
  claiming: boolean;
  claimMsg: string | null;
  onClaim: () => void;
}) {
  const COLS = 6;
  // Se construye de abajo arriba: primero los que tienes, luego los huecos
  const done = builders.filter((b) => b.owned);
  const todo = builders.filter((b) => !b.owned);
  const windows = [...done, ...todo];
  const rows = Math.max(1, Math.ceil(windows.length / COLS));
  const grid: (Builder | null)[][] = Array.from({ length: rows }, (_, r) =>
    Array.from({ length: COLS }, (_, c) => windows[r * COLS + c] ?? null),
  ).reverse(); // la fila 0 es la de abajo
  const floorsDone = Math.floor(done.length / COLS);
  const pct = builders.length ? Math.round((done.length / builders.length) * 100) : 0;
  const working = todo[0]?.id;
  const crew = done.slice(-3).reverse(); // los últimos en llegar, trabajando arriba

  return (
    <section className="mt-8 overflow-hidden rounded-[28px] bg-[linear-gradient(180deg,#eaf3ff_0%,#f7f9fc_70%)] ring-1 ring-black/[.06]">
      <div className="grid items-end gap-8 p-6 sm:p-8 lg:grid-cols-[minmax(0,360px)_1fr]">
        {/* El edificio */}
        <div className="relative mx-auto w-full max-w-[360px] pt-14">
          {/* Grúa */}
          {todo.length > 0 && (
            <div aria-hidden className="absolute right-2 top-0 h-[calc(100%-8px)] w-[120px]">
              <span className="absolute right-3 top-2 bottom-0 w-[6px] bg-[repeating-linear-gradient(180deg,#ff9f0a_0_8px,#ffb340_8px_16px)]" />
              <span className="absolute right-0 top-2 h-[6px] w-[120px] bg-[#ff9f0a]" />
              <span className="ab-hook absolute top-2 left-4 flex flex-col items-center">
                <span className="h-8 w-px bg-black/40" />
                <span className="h-3 w-5 rounded-sm bg-[#c9d3e0] ring-1 ring-black/10" />
              </span>
            </div>
          )}
          <div className="relative rounded-t-[10px] bg-white p-2.5 shadow-[0_10px_40px_-12px_rgba(0,40,120,.25)] ring-1 ring-black/[.06]">
            {/* Tejado o andamio */}
            <div className={`-mx-2.5 -mt-2.5 mb-2.5 h-2 rounded-t-[10px] ${todo.length ? "bg-[repeating-linear-gradient(90deg,#d5dbe3_0_10px,transparent_10px_18px)]" : "bg-[#0071e3]"}`} />
            <div className="space-y-1.5">
              {grid.map((row, r) => (
                <div key={r} className="grid grid-cols-6 gap-1.5">
                  {row.map((b, c) =>
                    !b ? (
                      <span key={c} className="aspect-square" />
                    ) : b.owned ? (
                      <span
                        key={b.id}
                        title={b.name}
                        className={`relative aspect-square overflow-hidden rounded-[6px] ring-2 ${b.holo ? "ring-[#ffcc00]" : "ring-[#cfe0f5]"} bg-[#dbe9fb]`}
                      >
                        {b.image && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={b.image} alt="" loading="lazy" className="h-full w-full object-cover" style={{ objectPosition: `50% ${b.focus}%` }} />
                        )}
                      </span>
                    ) : b.id === working ? (
                      <span key={b.id} title="En obras" className="ab-work relative grid aspect-square place-items-center rounded-[6px] border-2 border-dashed border-[#ff9f0a] bg-[#fff4e0]">
                        <span className="h-2 w-2 rounded-full bg-[#ff9f0a]" />
                      </span>
                    ) : (
                      <span key={b.id} className="aspect-square rounded-[6px] border border-dashed border-black/[.12]" />
                    ),
                  )}
                </div>
              ))}
            </div>
          </div>
          {/* Suelo */}
          <div className="h-3 rounded-b-[6px] bg-[#c7d0db]" />
        </div>

        {/* Qué es y qué da */}
        <div className="min-w-0 pb-2">
          <p className="text-[13px] font-semibold uppercase tracking-[.16em] text-[#0071e3]">La obra del álbum</p>
          <h2 className="mt-1 text-[28px] font-semibold leading-tight tracking-[-0.03em] sm:text-[32px]">
            {done.length === 0
              ? "La Escuela está por empezar"
              : todo.length === 0
                ? "La Escuela está terminada"
                : `${isMe ? "Tus" : `Los de ${ownerName}:`} ${done.length} ${done.length === 1 ? "personaje construye" : "personajes construyen"} la Escuela`}
          </h2>
          <p className="mt-2 max-w-[520px] text-[16px] leading-relaxed text-ink-2">
            Cada cromo es una ventana del edificio, con su personaje dentro. Cuanto más alta la Escuela, más monedas da cada día. Los cromos dorados
            dan el doble.
          </p>

          <div className="mt-5 max-w-[460px]">
            <div className="flex justify-between text-[14px] text-ink-2">
              <span>
                {floorsDone} {floorsDone === 1 ? "planta terminada" : "plantas terminadas"} · {done.length} de {builders.length} ventanas
              </span>
              <b className="tabular-nums text-ink">{pct} %</b>
            </div>
            <div className="mt-2 h-[6px] overflow-hidden rounded-full bg-black/[.07]">
              <div className="h-full rounded-full bg-[#0071e3]" style={{ width: `${pct}%` }} />
            </div>
          </div>

          {crew.length > 0 && todo.length > 0 && (
            <div className="mt-5 flex items-center gap-3">
              <span className="flex -space-x-2">
                {crew.map((b) =>
                  b.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img key={b.id} src={b.image} alt="" className="h-9 w-9 rounded-full object-cover ring-2 ring-white" style={{ objectPosition: `50% ${b.focus}%` }} />
                  ) : null,
                )}
              </span>
              <span className="text-[14px] text-mute">Trabajando en la planta {floorsDone + 1}. Acaba otro curso para sumar una ventana.</span>
            </div>
          )}

          {coins && (
            <div className="mt-6 flex flex-wrap items-center gap-4 rounded-[20px] bg-white px-5 py-4 ring-1 ring-black/[.06]">
              <span className="min-w-0">
                <span className="flex items-center gap-1.5 text-[17px] font-semibold">
                  La obra da <Coin size={17} /> {coins.perDay} al día
                </span>
                <span className="block text-[13px] text-mute">
                  {claimMsg ??
                    (coins.cards
                      ? `Se guardan ${ALBUM_MAX_DAYS} días: ven a recogerlas.${coins.iman ? ` Imán: +${coins.iman} %.` : ""}`
                      : "Acaba un curso para poner la primera ventana.")}
                </span>
              </span>
              {coins.coins > 0 && (
                <button
                  type="button"
                  onClick={onClaim}
                  disabled={claiming}
                  className="ml-auto flex items-center gap-1.5 rounded-full bg-[#ffd60a] px-5 py-2.5 text-[15px] font-semibold text-black transition hover:scale-[1.03] disabled:opacity-50"
                >
                  Recoger <Coin size={15} /> {coins.coins}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
