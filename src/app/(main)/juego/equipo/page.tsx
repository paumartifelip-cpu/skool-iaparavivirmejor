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

  return (
    <GameScreen bare eyebrow="Tus 5 cromos compiten cada día" title="Tu Equipo">
      <EquipoPanel
        players={team.players}
        slots={team.slots.map((p) => p?.id ?? null)}
        comp={team.comp}
        form={team.form}
        today={todayDuel(user.id)}
        last={recentDuels(user.id, 1)[0] ?? null}
        week={weekRecord(user.id)}
        division={admin ? null : divisionOf(user.id).division}
        admin={admin}
      />
    </GameScreen>
  );
}
