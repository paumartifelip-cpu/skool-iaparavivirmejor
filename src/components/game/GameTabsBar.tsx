import { requireUser } from "@/lib/auth/auth";
import { balanceOf } from "@/lib/rewards/coins";
import { nextGoal } from "@/lib/game/objectives";
import { ensureMember } from "@/lib/game/vm";
import GameTabs from "./GameTabs";

/** La barra del juego con sus datos: equipo, monedas y si hay un premio de objetivo por reclamar. */
export default async function GameTabsBar() {
  const user = await requireUser();
  const team = await ensureMember(user);
  return <GameTabs team={team} coins={await balanceOf(user.id)} claimable={user.role !== "admin" && (await nextGoal(user.id))?.state === "reclamar"} />;
}
