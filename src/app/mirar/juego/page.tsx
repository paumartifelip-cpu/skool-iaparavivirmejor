import GameStage from "@/components/vm/GameStage";
import VmHome from "@/components/vm/VmHome";
import { mapaInventado } from "@/lib/game/mapa-inventado";
import { almostThere } from "@/lib/game/vm";
import { QUESTIONS } from "@/lib/game/vm-rules";
import { LUCIA } from "@/lib/mirar/datos";

/** El juego con el mapa a medio repartir (inventado): se puede girar el mundo y tocar países, pero no atacar. */
export default async function Page() {
  const countries = await mapaInventado();
  const almost = almostThere(LUCIA.team, countries);
  return (
    <GameStage>
      <VmHome
        countries={countries}
        myTeam={LUCIA.team}
        almost={almost.map(({ id, name, owner, done, max }) => ({ id, name, owner, done, max }))}
        canAttack
        canReto
        attacksLeft={2}
        admin={false}
        phone={{ streak: LUCIA.streak, coins: LUCIA.coins, xp: LUCIA.xp, questions: QUESTIONS, defense: null, playingCountry: null }}
      />
    </GameStage>
  );
}
