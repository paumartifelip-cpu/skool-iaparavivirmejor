"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import Coin from "@/components/coins/Coin";
import { build } from "@/lib/client-actions";
import { fireworks, haptic, sounds } from "@/lib/fx";
import { BUILDING_COST, BUILDINGS, type BuildingId } from "@/lib/game-rules";

/** Tu ciudad: 4 edificios con poderes, de 3 niveles cada uno. Aquí es donde se gastan las monedas a la larga. */
export default function CityPanel({ city, balance, season }: { city: Record<BuildingId, number>; balance: number; season: number }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const built = Object.values(city).reduce((n, l) => n + l, 0);

  function up(id: BuildingId) {
    start(async () => {
      try {
        const r = await build(id);
        sounds.fanfare();
        haptic([30, 40, 60]);
        fireworks(r.level === 3 ? 6 : 3);
        router.refresh();
      } catch (e) {
        alert((e as Error).message);
      }
    });
  }

  return (
    <section id="ciudad" className="scroll-mt-44 rounded-[28px] bg-white shadow-[0_1px_2px_rgba(0,0,0,.04),0_12px_40px_rgba(0,0,0,.05)] p-6 sm:p-8">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
        </div>
        <span className="rounded-full bg-page px-3 py-1 text-[13px] font-semibold text-ink-2">
          Temporada {season} · {built} de 12 niveles construidos
        </span>
      </div>
      <div className="mt-5 grid gap-3 md:grid-cols-2">
        {(Object.keys(BUILDINGS) as BuildingId[]).map((id) => {
          const b = BUILDINGS[id];
          const level = city[id];
          const max = level >= BUILDING_COST.length;
          const cost = BUILDING_COST[level];
          const can = !max && balance >= cost;
          return (
            <div key={id} className="flex gap-4 rounded-[22px] bg-page p-5">
              <span className="grid h-14 w-14 shrink-0 place-items-center rounded-[18px] bg-white text-[30px]">{b.emoji}</span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <b className="text-[16px]">{b.name}</b>
                  <span className="flex gap-1" title={`Nivel ${level} de 3`}>
                    {[1, 2, 3].map((l) => (
                      <span key={l} className={`h-2.5 w-2.5 rounded-full ${l <= level ? "bg-ink" : "bg-[#d2d2d7]"}`} />
                    ))}
                  </span>
                </div>
                <p className="mt-0.5 text-[14px] text-ink-2">{b.what}</p>
                <p className="mt-1.5 text-[13px]">
                  {level ? (
                    <>
                      Ahora: <b>{b.levels[level - 1]}</b>
                    </>
                  ) : (
                    <span className="text-mute">Aún no lo has construido</span>
                  )}
                  {!max && (
                    <>
                      {" · "}Siguiente: <b>{b.levels[level]}</b>
                    </>
                  )}
                </p>
                {max ? (
                  <p className="mt-2 text-[13px] font-bold text-[#2f9e44]">✓ Nivel máximo</p>
                ) : (
                  <button
                    onClick={() => up(id)}
                    disabled={!can || pending}
                    className="mt-2 rounded-full bg-ink px-4 py-1.5 text-[13px] font-medium text-white hover:bg-black disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {level ? `Subir a nivel ${level + 1}` : "Construir"} · {cost} <Coin size={12} />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
