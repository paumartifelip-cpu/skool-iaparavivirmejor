import PathLocked from "@/components/game/PathLocked";
import { pathGate } from "@/lib/game/game-path";
import SbcBoard, { type Copy } from "@/components/rewards/club/SbcBoard";
import GameScreen from "@/components/game/GameScreen";
import { requireUser } from "@/lib/auth/auth";
import { weekWindow } from "@/lib/rewards/coins";
import { db } from "@/lib/core/db";
import { SBCS } from "@/lib/rewards/sbc-rules";

export const metadata = { title: "Puzles" };

export default async function RetosPage() {
  const user = await requireUser();
  const gate = await pathGate(user, "puzles");
  if (gate) return <PathLocked step={gate} />;
  const week = weekWindow().key;
  const done = (
    await db.prepare("SELECT sbc_id FROM sbc_claims WHERE user_id = ? AND period IN (?, 'siempre')").all(user.id, week) as { sbc_id: string }[]
  ).map((r) => r.sbc_id);
  const copies = await db
      .prepare(
        `SELECT u.card_id, k.name, COALESCE(k.image, c.cover) AS image, k.focus, k.rarity,
         COALESCE(NULLIF(c.shelf, ''), k.name) AS family, u.copies
       FROM user_cards u JOIN cards k ON k.id = u.card_id LEFT JOIN courses c ON c.id = k.course_id
       WHERE u.user_id = ? AND u.copies > 0 AND k.active = 1 ORDER BY u.copies DESC`,
      )
      .all(user.id) as Copy[];

  return (
    <GameScreen
      eyebrow="Puzles"
      title="Cambia tus repetidas por premios"
      steps={[
        ["Elige un puzle", "Cada uno pide personajes repetidos de una forma distinta."],
        ["Pon tus repetidas", "O pulsa «Rellenar solo» y lo hace por ti."],
        ["Llévate el premio", "Monedas, sobres o un personaje especial."],
      ]}
    >
      <SbcBoard sbcs={SBCS} done={done} copies={copies} />
      <p className="text-[14px] text-white/50">
        Ojo: los repetidos que entregas desaparecen, así que elige bien.
      </p>
    </GameScreen>
  );
}
