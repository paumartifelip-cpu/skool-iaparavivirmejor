"use client";

import Coin from "@/components/rewards/coins/Coin";
import { ALBUM_MAX_DAYS } from "@/lib/game/vm-rules";

type Worker = { id: string; name: string; image: string | null; focus: number; holo: boolean; owned: boolean };

/** Lo que hace cada uno de los que se ven trabajando (solo de adorno). */
const JOBS = ["Cargando", "Contando", "Estudiando", "Ayudando"];

/**
 * Los personajes de tus cromos trabajan y dan las monedas del álbum cada día
 * (las de siempre: según las lecciones de cada curso, el doble con el cromo dorado; se guardan unos días).
 * Se ven 3 o 4 trabajando; el texto dice claro que trabajan todos y cuánto dan.
 */
export default function AlbumCrew({
  workers,
  isMe,
  ownerName,
  coins,
  claiming,
  claimMsg,
  onClaim,
}: {
  workers: Worker[];
  isMe: boolean;
  ownerName: string;
  coins: { cards: number; perDay: number; iman: number; days: number; coins: number } | null;
  claiming: boolean;
  claimMsg: string | null;
  onClaim: () => void;
}) {
  const mine = workers.filter((w) => w.owned);
  // Los dorados delante; se ven 4 como mucho (3 en móvil)
  const shown = [...mine].sort((a, b) => Number(b.holo) - Number(a.holo)).slice(0, 4);
  const n = mine.length;

  return (
    <section className="mt-8 overflow-hidden rounded-[28px] bg-[linear-gradient(180deg,#eaf3ff_0%,#f7f9fc_80%)] ring-1 ring-black/[.06]">
      <div className="grid items-center gap-8 p-6 sm:p-8 lg:grid-cols-[1fr_minmax(0,460px)]">
        <div className="min-w-0">
          <p className="text-[13px] font-semibold uppercase tracking-[.16em] text-[#0071e3]">Tus personajes trabajan</p>
          <h2 className="mt-1 text-[28px] font-semibold leading-tight tracking-[-0.03em] sm:text-[34px]">
            {n === 0
              ? "Aún no tienes a nadie trabajando"
              : isMe
                ? `${n === 1 ? "Tu personaje está trabajando" : `Todos tus personajes (${n}) están trabajando`}`
                : `Los ${n} personajes de ${ownerName} están trabajando`}
          </h2>
          {coins ? (
            <p className="mt-3 flex flex-wrap items-center gap-x-2 text-[20px] text-ink-2">
              {n ? "y te dan" : "Acaba un curso y tu primer personaje se pone a trabajar:"}
              <span className="inline-flex items-center gap-1.5 font-semibold text-ink">
                <Coin size={20} /> {coins.perDay} {coins.perDay === 1 ? "moneda" : "monedas"} al día
              </span>
            </p>
          ) : (
            <p className="mt-3 text-[17px] text-ink-2">Cada personaje del álbum da monedas cada día.</p>
          )}
          <p className="mt-2 max-w-[520px] text-[15px] leading-relaxed text-mute">
            Cada cromo que consigues es un personaje más trabajando. Da más cuanto más largo es su curso, y el doble si es dorado.
            {coins ? ` Lo que ganan se guarda ${ALBUM_MAX_DAYS} días.` : ""}
            {coins?.iman ? ` Imán: +${coins.iman} %.` : ""}
          </p>

          {coins && (
            <div className="mt-6 flex flex-wrap items-center gap-4">
              {coins.coins > 0 ? (
                <button
                  type="button"
                  onClick={onClaim}
                  disabled={claiming}
                  className="flex items-center gap-2 rounded-full bg-[#ffd60a] px-6 py-3 text-[16px] font-semibold text-black transition hover:scale-[1.03] disabled:opacity-50"
                >
                  Recoger <Coin size={16} /> {coins.coins}
                </button>
              ) : null}
              <span className="text-[14px] text-mute">{claimMsg ?? (coins.coins > 0 ? "Ya puedes recoger lo de estos días." : n ? "Hoy ya lo has recogido. Vuelve mañana." : "")}</span>
            </div>
          )}
        </div>

        {/* 3 o 4 trabajando */}
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
          {(shown.length ? shown : [null, null, null]).map((w, i) => (
            <div key={w?.id ?? i} className={`${i === 3 ? "max-sm:hidden" : ""}`}>
              <div
                className="ac-work relative aspect-[3/4] overflow-hidden rounded-[18px] bg-white shadow-[0_12px_30px_-14px_rgba(0,40,120,.35)] ring-1 ring-black/[.06]"
                style={{ animationDelay: `${i * 0.35}s` }}
              >
                {w?.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={w.image} alt={w.name} className="h-full w-full object-cover" style={{ objectPosition: `50% ${w.focus}%` }} />
                ) : (
                  <span className="grid h-full place-items-center text-[13px] text-mute">Libre</span>
                )}
                {w?.holo && <span className="absolute inset-0 rounded-[18px] ring-2 ring-inset ring-[#ffcc00]" />}
              </div>
              {w && (
                <p className="mt-2 truncate text-center text-[12px] text-mute">
                  <span className="ac-dot mr-1 inline-block h-1.5 w-1.5 rounded-full bg-[#34c759] align-middle" />
                  {JOBS[i % JOBS.length]}
                </p>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
