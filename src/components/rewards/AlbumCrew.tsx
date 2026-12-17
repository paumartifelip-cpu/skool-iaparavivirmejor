"use client";

import Coin from "@/components/rewards/coins/Coin";
import { ALBUM_MAX_DAYS } from "@/lib/game/vm-rules";
import Bola from "@/components/ui/Bola";

type Worker = { id: string; name: string; image: string | null; focus: number; holo: boolean; owned: boolean };

/**
 * Franja compacta del álbum: muestra de un vistazo los personajes trabajando,
 * cuántas monedas generan al día y el botón de recoger con animación.
 */
export default function AlbumCrew({
  workers,
  isMe,
  ownerName,
  coins,
  claiming,
  claimMsg,
  justClaimed,
  onClaim,
}: {
  workers: Worker[];
  isMe: boolean;
  ownerName: string;
  coins: { cards: number; perDay: number; iman: number; days: number; coins: number } | null;
  claiming: boolean;
  claimMsg: string | null;
  justClaimed?: number | null;
  onClaim: () => void;
}) {
  const mine = workers.filter((w) => w.owned);
  const shown = [...mine].sort((a, b) => Number(b.holo) - Number(a.holo)).slice(0, 4);
  const n = mine.length;

  return (
    <section className={`${n === 0 ? "max-sm:hidden" : ""} ${coins?.coins ? "max-sm:-order-2" : ""} max-sm:mt-4 max-sm:flex-col max-sm:items-stretch max-sm:gap-3 mt-6 flex flex-wrap items-center justify-between gap-4 rounded-[20px] bg-[linear-gradient(135deg,#eef5ff_0%,#ffffff_75%)] px-4 py-3.5 shadow-[0_8px_24px_-14px_rgba(15,23,42,.12)] ring-1 ring-black/[.07] sm:px-5`}>
      <div className="flex min-w-0 items-center gap-3.5">
        {/* Mini avatares solapados de tus personajes trabajando */}
        <div className="flex -space-x-2.5 max-sm:hidden">
          {(shown.length ? shown : [null]).map((w, i) => (
            <span
              key={w?.id ?? i}
              className="ac-work relative h-10 w-10 shrink-0 overflow-hidden rounded-full bg-white shadow-sm ring-2 ring-white"
              style={{ animationDelay: `${i * 0.3}s` }}
            >
              {w?.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={w.image} alt={w.name} className="h-full w-full object-cover" style={{ objectPosition: `50% ${w.focus}%` }} />
              ) : (
                <span className="grid h-full place-items-center"><Bola name="album" size={20} /></span>
              )}
            </span>
          ))}
          {n > 4 && (
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#e6eefc] text-[12px] font-bold text-[#0a84ff] ring-2 ring-white">
              +{n - 4}
            </span>
          )}
        </div>

        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[15px] font-semibold text-ink">
            <span className="max-sm:hidden ac-dot inline-block h-2 w-2 rounded-full bg-[#34c759]" aria-hidden />
            <span>
              {n === 0
                ? "Sin personajes trabajando aún"
                : isMe
                  ? `${n} ${n === 1 ? "personaje generando" : "personajes generando"}`
                  : `${n} ${n === 1 ? "personaje" : "personajes"} de ${ownerName}`}
            </span>
            {coins && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#fff6d6] px-2.5 py-0.5 text-[13px] font-bold text-[#8a5a00]">
                <Coin size={13} /> {coins.perDay}/día
              </span>
            )}
          </div>
          <p className="mt-0.5 text-[12.5px] text-mute max-sm:hidden">
            {claimMsg ??
              (coins
                ? coins.coins > 0
                  ? `Tienes monedas listas para recoger (se guardan hasta ${ALBUM_MAX_DAYS} días).`
                  : n
                    ? `Al día · se guardan hasta ${ALBUM_MAX_DAYS} días${coins.iman ? ` · Imán +${coins.iman} %` : ""}.`
                    : "Termina un curso para desbloquear tu primer personaje."
                : "Cada cromo del álbum genera monedas cada día.")}
          </p>
        </div>
      </div>

      {coins && (
        <div className="relative flex shrink-0 items-center gap-2.5">
          {justClaimed ? (
            <span className="cr-stamp inline-flex items-center gap-1.5 rounded-full bg-[#e6f4ea] px-4 py-2 text-[14px] font-bold text-[#16a34a] ring-1 ring-[#16a34a]/25">
              +{justClaimed} <Coin size={15} /> ¡Recogidas!
            </span>
          ) : coins.coins > 0 ? (
            <button
              type="button"
              onClick={onClaim}
              disabled={claiming}
              className="max-sm:min-h-12 max-sm:w-full max-sm:justify-center max-sm:!text-[17px] ps-sel flex items-center gap-1.5 rounded-full bg-[#ffd60a] px-4 py-2 text-[14px] font-bold text-black shadow-sm transition hover:scale-[1.03] disabled:opacity-50"
            >
              {claiming ? "Recogiendo…" : <>Recoger <Coin size={15} /> {coins.coins}</>}
            </button>
          ) : null}
        </div>
      )}
    </section>
  );
}
