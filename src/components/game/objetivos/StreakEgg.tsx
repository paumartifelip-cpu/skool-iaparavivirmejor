import Link from "next/link";
import { EGG_COINS, EGG_DAYS, eggStage } from "@/lib/game/streak-egg";

function eggImageFor(days: number, hatched: boolean): string {
  if (hatched || days >= EGG_DAYS) return "/seed/egg/stage-3.jpg";
  if (days >= 8) return "/seed/egg/stage-2.jpg";
  if (days >= 3) return "/seed/egg/stage-1.jpg";
  return "/seed/egg/stage-0.jpg";
}

/** El huevo misterioso de la racha: cada día aparecen más grietas; a los 14 días nace un personaje de Oro. */
export default function StreakEgg({ streak, hatchedCount }: { streak: number; hatchedCount: number }) {
  const done = Math.max(0, streak);
  const progress = done > 0 && done % EGG_DAYS === 0 ? EGG_DAYS : done % EGG_DAYS;
  const hatched = progress === EGG_DAYS;
  const stage = eggStage(progress);
  const src = eggImageFor(progress, hatched);
  const wobble = !hatched && progress >= 8;

  return (
    <div className="bg-white p-6 sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[13px] font-semibold uppercase tracking-[.14em] text-[#e8590c]">
            {hatched ? "¡Abierto hoy!" : `Huevo #${hatchedCount + 1}`}
          </p>
          <h3 className="mt-1 text-[24px] font-semibold tracking-[-0.02em] text-[#1f1f1f]">Huevo misterioso</h3>
          <p className="mt-0.5 text-[14px] text-[#5f6368]">{stage.label}</p>
        </div>
        <div className="rounded-2xl bg-[#fff6ec] px-4 py-2.5 text-right ring-1 ring-[#e8590c]/15">
          <p className="text-[12px] font-semibold uppercase tracking-[.12em] text-[#e8590c]">Al abrirse</p>
          <p className="mt-0.5 text-[14px] font-medium text-[#1f1f1f]">1 personaje de Oro + {EGG_COINS} monedas</p>
        </div>
      </div>

      <div className="my-2 flex justify-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt={hatched ? "Huevo misterioso abierto con una criatura saliendo" : `Huevo misterioso: día ${progress} de ${EGG_DAYS}`}
          className={`h-[260px] w-[260px] object-contain sm:h-[300px] sm:w-[300px] ${wobble ? "egg-wobble" : ""}`}
          style={wobble ? { transformOrigin: "50% 82%" } : undefined}
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[20px] font-semibold tracking-[-0.02em] text-[#1f1f1f]">
            {hatched ? "¡Un personaje ha salido del huevo!" : `Día ${progress} de ${EGG_DAYS}`}
          </p>
          <p className="mt-0.5 text-[14px] text-[#5f6368]">{stage.hint}</p>
        </div>
        {hatched && (
          <Link
            href="/juego/personajes"
            className="shrink-0 rounded-full bg-[#e8590c] px-5 py-2.5 text-[15px] font-semibold text-white transition hover:brightness-105"
          >
            Abrir mi personaje →
          </Link>
        )}
      </div>

      {/* 14 segmentos: una marca por cada día de incubación */}
      <div className="mt-5 grid grid-cols-14 gap-1.5" aria-hidden>
        {Array.from({ length: EGG_DAYS }, (_, i) => (
          <span
            key={i}
            className="h-2 rounded-full transition-colors"
            style={{ background: i < progress ? "#e8590c" : "rgba(0,0,0,.08)" }}
          />
        ))}
      </div>
    </div>
  );
}
