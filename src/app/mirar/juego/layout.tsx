import GameBackdrop from "@/components/game/GameBackdrop";
import GameTabs from "@/components/game/GameTabs";
import { LUCIA } from "@/lib/mirar/datos";

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <GameBackdrop>
      <GameTabs team={LUCIA.team} coins={LUCIA.coins} streak={LUCIA.streak} xp={LUCIA.xp} claimable={false} />
      {children}
    </GameBackdrop>
  );
}
