import Link from "next/link";
import { eggStageCopy, type EggStage, type EggVisualState } from "@/lib/game/streak-egg";

const STAGE_IMG: Record<EggStage, string> = {
  0: "/seed/egg/stage-0.jpg",
  1: "/seed/egg/stage-1.jpg",
  2: "/seed/egg/stage-2.jpg",
  3: "/seed/egg/stage-3.jpg",
  4: "/seed/egg/stage-4.jpg",
  5: "/seed/egg/stage-5.jpg",
  6: "/seed/egg/stage-6.jpg",
  7: "/seed/egg/stage-7.jpg",
  8: "/seed/egg/stage-8.jpg",
  9: "/seed/egg/stage-9.jpg",
};

/**
 * El huevo misterioso: crece cada día de racha y aparecen grietas, pero nunca sabes cuánto le falta.
 * A veces se abre rápido (pequeño) y a veces crece muchísimo antes de romperse (gigante, premio épico).
 */
export default function StreakEgg({ state, hatchedCount }: { state: EggVisualState; hatchedCount: number }) {
  const { stage, scale, daysInEgg, hatchedToday } = state;
  const copy = eggStageCopy(stage, daysInEgg);
  const wobble = stage >= 6 && stage <= 8;

  return (
    <div className="bg-white p-6 sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[13px] font-semibold uppercase tracking-[.14em] text-[#e8590c]">
            {hatchedToday ? `¡${hatchedToday.label}!` : `Huevo #${hatchedCount + 1}`}
          </p>
          <h3 className="mt-1 text-[24px] font-semibold tracking-[-0.02em] text-[#1f1f1f]">Huevo misterioso</h3>
          <p className="mt-0.5 text-[14px] text-[#5f6368]">
            {hatchedToday
              ? `Se abrió tras ${daysInEgg} ${daysInEgg === 1 ? "día" : "días"} de incubación`
              : daysInEgg > 0
                ? `Incubando (${daysInEgg} ${daysInEgg === 1 ? "día" : "días"})`
                : "Esperando el primer día de racha"}
          </p>
        </div>
        <div className="rounded-2xl bg-[#fff6ec] px-4 py-2.5 text-right ring-1 ring-[#e8590c]/15">
          <p className="text-[12px] font-semibold uppercase tracking-[.12em] text-[#e8590c]">
            {hatchedToday ? "Te ha tocado" : "¿Qué hay dentro?"}
          </p>
          <p className="mt-0.5 text-[14px] font-medium text-[#1f1f1f]">
            {hatchedToday ? hatchedToday.rewardText : "Misterio · cuanto más crece, mejor"}
          </p>
        </div>
      </div>

      {/* El huevo crece físicamente cada día que aguanta sin romperse */}
      <div className="my-2 flex h-[280px] items-center justify-center overflow-hidden sm:h-[320px]">
        <div
          className="transition-transform duration-500"
          style={{ transform: `scale(${scale.toFixed(3)})`, transformOrigin: "50% 80%" }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={STAGE_IMG[stage]}
            alt={hatchedToday ? "Huevo misterioso abierto con una criatura saliendo" : "Huevo misterioso incubándose"}
            className={`h-[240px] w-[240px] object-contain sm:h-[270px] sm:w-[270px] ${wobble ? "egg-wobble" : ""}`}
            style={wobble ? { transformOrigin: "50% 82%" } : undefined}
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[20px] font-semibold tracking-[-0.02em] text-[#1f1f1f]">{copy.title}</p>
          <p className="mt-0.5 text-[14px] text-[#5f6368]">{copy.subtitle}</p>
        </div>
        {hatchedToday && (
          <Link
            href="/juego/personajes"
            className="shrink-0 rounded-full bg-[#e8590c] px-5 py-2.5 text-[15px] font-semibold text-white transition hover:brightness-105"
          >
            Abrir mi premio →
          </Link>
        )}
      </div>
    </div>
  );
}
