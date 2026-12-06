import PathLocked from "@/components/game/PathLocked";
import { learnedOf, pathGate } from "@/lib/game-path";
import EquipoPanel from "@/components/game/EquipoPanel";
import GameScreen from "@/components/game/GameScreen";
import { requireUser } from "@/lib/auth";
import { settleDivisions } from "@/lib/divisions";
import { teamOf, todayDuel } from "@/lib/equipo";

export const metadata = { title: "Tu Equipo" };

/** Tu Equipo: tus 5 cromos compiten cada día en una competición distinta contra otro alumno de tu división. */
export default async function EquipoPage() {
  const user = await requireUser();
  const gate = pathGate(user, "equipo");
  if (gate) return <PathLocked step={gate} lessons={learnedOf(user.id).lessons} />;
  settleDivisions();
  const admin = user.role === "admin";
  const team = teamOf(user.id);

  return (
    <GameScreen bare eyebrow="Tus 5 cromos compiten cada día" title="Tu Equipo">
      <EquipoPanel
        players={team.players}
        slots={team.slots.map((p) => p?.id ?? null)}
        comp={team.comp}
        today={todayDuel(user.id)}
        admin={admin}
      />
    </GameScreen>
  );
}
