import GameScreen from "@/components/game/GameScreen";
import GangPanel from "@/components/game/GangPanel";
import Locked from "@/components/game/Locked";
import { requireUser } from "@/lib/auth";
import { features } from "@/lib/game-features";
import { gangBoard, gangIdOf, gangRewardClaimed, settleGangWeek } from "@/lib/gangs";

export const metadata = { title: "Pandillas" };

export default async function PandillasPage() {
  const user = await requireUser();
  settleGangWeek();
  const F = features(user);
  const steps: [string, string][] = [
    ["Crea o únete a una", "Equipos de 2 a 10 personas."],
    ["Reto entre todos", "10 lecciones por persona a la semana. Si lo conseguís, sobre para cada uno."],
    ["Compite con las demás", "La pandilla con más monedas por persona gana 40 para cada miembro."],
  ];
  if (!F.pandillas.open)
    return (
      <GameScreen eyebrow="En equipo" title="Pandillas" steps={steps}>
        <Locked f={F.pandillas} />
      </GameScreen>
    );
  const gangs = gangBoard();
  const mine = gangIdOf(user.id);
  return (
    <GameScreen eyebrow="En equipo" title="Pandillas" steps={steps}>
      <GangPanel mine={gangs.find((g) => g.id === mine) ?? null} board={gangs} claimed={gangRewardClaimed(user.id)} myId={user.id} />
    </GameScreen>
  );
}
