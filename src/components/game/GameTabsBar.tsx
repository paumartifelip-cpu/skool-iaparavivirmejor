import { requireUser } from "@/lib/auth/auth";
import { balanceOf } from "@/lib/rewards/coins";
import { streakOf } from "@/lib/rewards/achievements";
import { xpOf } from "@/lib/game/game-rank";
import { nextGoal } from "@/lib/game/objectives";
import { ensureMember } from "@/lib/game/vm";
import GameTabs from "./GameTabs";

/** La barra del juego con sus datos: equipo, racha, Paúntos, monedas y si hay un premio de objetivo por reclamar. */
export default async function GameTabsBar() {
  const user = await requireUser();
  // Todo a la vez.
  const [team, coins, streak, xp, goal] = await Promise.all([
    ensureMember(user),
    balanceOf(user.id),
    streakOf(user.id),
    xpOf(user.id),
    user.role === "admin" ? null : nextGoal(user.id),
  ]);
  return <GameTabs team={team} coins={coins} streak={streak.current} xp={xp} claimable={goal?.state === "reclamar"} />;
}
