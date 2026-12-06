import PathLocked from "@/components/game/PathLocked";
import { learnedOf, pathGate } from "@/lib/game-path";
import { cached } from "@/lib/memo";
import GameScreen from "@/components/game/GameScreen";
import SeasonPass from "@/components/game/SeasonPass";
import { requireUser } from "@/lib/auth";
import { serverTime } from "@/lib/coins";
import { db } from "@/lib/db";
import { TIER_POINTS, type FrameId } from "@/lib/game-rules";
import { seasonBoard, seasonState, settleLastSeason } from "@/lib/season";

export const metadata = { title: "Temporada" };

export default async function TemporadaPage() {
  const user = await requireUser();
  const gate = pathGate(user, "temporada");
  if (gate) return <PathLocked step={gate} lessons={learnedOf(user.id).lessons} />;
  settleLastSeason();
  const season = seasonState(user.id);
  const me = db.prepare("SELECT frame FROM users WHERE id = ?").get(user.id) as { frame: string | null };
  const has = (tier: number) => !!db.prepare("SELECT 1 FROM season_claims WHERE user_id = ? AND tier = ?").get(user.id, tier);
  const frames = (["bronce", "plata", "oro"] as FrameId[]).filter((_, i) => has([8, 16, 24][i]));
  return (
    <GameScreen
      eyebrow={`Temporada ${season.n}`}
      title="Pase de temporada"
      steps={[
        ["Gana monedas", "Aprendiendo y jugando, como siempre. No hay que pagar nada."],
        ["Sube escalones", `Cada ${TIER_POINTS} monedas, un escalón. Cada escalón trae un regalo.`],
        ["Llega al 30", "El personaje de la temporada solo se consigue ahora. Después, no vuelve."],
      ]}
    >
      <SeasonPass serverNow={serverTime()} season={season} board={cached(`season:${season.n}`, 30_000, () => seasonBoard(10))} myId={user.id} frame={me.frame} frames={frames} />
    </GameScreen>
  );
}
