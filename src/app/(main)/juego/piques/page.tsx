import GameScreen from "@/components/game/GameScreen";
import Locked from "@/components/game/Locked";
import PiquePanel from "@/components/game/PiquePanel";
import { requireUser } from "@/lib/auth";
import { balanceOf, serverTime } from "@/lib/coins";
import { shieldedToday } from "@/lib/game";
import { weekEvent } from "@/lib/game-events";
import { features } from "@/lib/game-features";
import { inspectionPreview, piqueFeed, piquesAgainst, piquesLeft, piquesPerWeek, piqueTargets, unseenPiques } from "@/lib/pique";

export const metadata = { title: "Piques" };

export default async function PiquesPage() {
  const user = await requireUser();
  const F = features(user);
  const steps: [string, string][] = [
    ["Tienes una carta por semana", "Foco, Inspección o Trato. Cada una cuesta unas pocas monedas."],
    ["Elige a quién", "Le sacas monedas del monedero. Su nivel y su puesto nunca bajan."],
    ["Aprender te protege", "Si hoy has completado una lección, nadie te puede hacer un pique."],
  ];
  if (!F.piques.open)
    return (
      <GameScreen eyebrow="Pica a tus compañeros" title="Piques" steps={steps}>
        <Locked f={F.piques} />
      </GameScreen>
    );
  return (
    <GameScreen eyebrow="Pica a tus compañeros" title="Piques" steps={steps}>
      <PiquePanel
        serverNow={serverTime()}
        left={piquesLeft(user.id)}
        perWeek={piquesPerWeek()}
        peace={weekEvent().code === "paz"}
        balance={balanceOf(user.id)}
        shielded={shieldedToday(user.id)}
        targets={piqueTargets(user.id)}
        inspection={inspectionPreview(user.id)}
        against={piquesAgainst(user.id)}
        unseen={unseenPiques(user.id)}
        feed={piqueFeed()}
      />
    </GameScreen>
  );
}
