import EquipoPanel from "@/components/game/EquipoPanel";
import GameScreen from "@/components/game/GameScreen";
import { requireUser } from "@/lib/auth";
import { divisionOf, settleDivisions } from "@/lib/divisions";
import { recentDuels, teamOf, todayDuel, weekRecord } from "@/lib/equipo";

export const metadata = { title: "Tu Equipo" };

/** Tu Equipo: tus 5 cromos compiten cada día en una competición distinta contra otro alumno de tu división. */
export default async function EquipoPage() {
  const user = await requireUser();
  settleDivisions();
  const admin = user.role === "admin";
  const team = teamOf(user.id);
  const rec = weekRecord(user.id);
  const today = todayDuel(user.id);

  return (
    <GameScreen
      compact
      eyebrow="Tus 5 cromos compiten cada día"
      title="Tu Equipo"
      aside={
        <div className="flex items-center gap-2 rounded-2xl bg-white/[.07] px-4 py-2.5 ring-1 ring-white/10">
          <span className="text-[12px] font-semibold uppercase tracking-[.16em] text-white/55">Esta semana</span>
          {(
            [
              ["V", rec.w, "#34c759"],
              ["E", rec.d, "#ffd60a"],
              ["D", rec.l, "#ff453a"],
            ] as const
          ).map(([k, n, c]) => (
            <span key={k} className="flex items-center gap-1 text-[17px] font-black tabular-nums">
              <span className="grid h-6 w-6 place-items-center rounded-md text-[12px] text-[#070a17]" style={{ background: c }}>
                {k}
              </span>
              {n}
            </span>
          ))}
        </div>
      }
    >
      <EquipoPanel
        players={team.players}
        slots={team.slots.map((p) => p?.id ?? null)}
        comp={team.comp}
        form={team.form}
        today={today}
        recent={recentDuels(user.id).filter((m) => m.day !== today?.day)}
        division={admin ? null : divisionOf(user.id).division}
        admin={admin}
      />
    </GameScreen>
  );
}
