import GameScreen from "@/components/game/GameScreen";
import OncePanel from "@/components/game/OncePanel";
import { requireUser } from "@/lib/auth";
import { divisionOf, settleDivisions } from "@/lib/divisions";
import { recentMatches, teamOf, todayMatch, weekRecord } from "@/lib/once";

export const metadata = { title: "Mi Once" };

/** Mi Once: tu equipo de fútbol con los cromos que ganas terminando cursos, y un partido cada día. */
export default async function OncePage() {
  const user = await requireUser();
  settleDivisions();
  const admin = user.role === "admin";
  const team = teamOf(user.id);
  const rec = weekRecord(user.id);
  const today = todayMatch(user.id);

  return (
    <GameScreen
      compact
      eyebrow="Tu equipo con tus cromos"
      title="Mi Once"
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
      <OncePanel
        players={team.players}
        formation={team.lineup.formation}
        slots={team.lineup.slots.map((p) => p?.id ?? null)}
        form={team.form}
        today={today}
        recent={recentMatches(user.id).filter((m) => m.day !== today?.day)}
        division={admin ? null : divisionOf(user.id).division}
        admin={admin}
      />
    </GameScreen>
  );
}
