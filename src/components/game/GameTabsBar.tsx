import { requireUser } from "@/lib/auth/auth";
import { balanceOf } from "@/lib/rewards/coins";
import { nextGoal } from "@/lib/game/objectives";
import { ensureMember } from "@/lib/game/vm";
import GameTabs from "./GameTabs";

/** La barra del juego con sus datos: equipo, monedas y si hay un premio de objetivo por reclamar. */
export default async function GameTabsBar() {
  const user = await requireUser();
  // Equipo, monedas y objetivo a la vez.
  const [team, coins, goal] = await Promise.all([ensureMember(user), balanceOf(user.id), user.role === "admin" ? null : nextGoal(user.id)]);
  return <GameTabs team={team} coins={coins} claimable={goal?.state === "reclamar"} />;
}
