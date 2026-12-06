import PathLocked from "@/components/game/PathLocked";
import { learnedOf, pathGate } from "@/lib/game-path";
import SbcBoard, { type Copy } from "@/components/club/SbcBoard";
import GameScreen from "@/components/game/GameScreen";
import { requireUser } from "@/lib/auth";
import { weekWindow } from "@/lib/coins";
import { db } from "@/lib/db";
import { SBCS } from "@/lib/sbc-rules";

export const metadata = { title: "Retos de plantilla" };

export default async function RetosPage() {
  const user = await requireUser();
  const gate = pathGate(user, "puzles");
  if (gate) return <PathLocked step={gate} lessons={learnedOf(user.id).lessons} />;
  const week = weekWindow().key;
  const done = (
    db.prepare("SELECT sbc_id FROM sbc_claims WHERE user_id = ? AND period IN (?, 'siempre')").all(user.id, week) as { sbc_id: string }[]
  ).map((r) => r.sbc_id);
  const copies = db
    .prepare(
      `SELECT u.card_id, k.name, COALESCE(k.image, c.cover) AS image, k.focus, k.rarity,
         COALESCE(NULLIF(c.shelf, ''), k.name) AS family, u.copies
       FROM user_cards u JOIN cards k ON k.id = u.card_id LEFT JOIN courses c ON c.id = k.course_id
       WHERE u.user_id = ? AND u.copies > 0 AND k.active = 1 ORDER BY u.copies DESC`,
    )
    .all(user.id) as Copy[];

  return (
    <GameScreen
      eyebrow="Retos de plantilla"
      title="Cambia tus repetidas por premios"
      steps={[
        ["Elige un reto", "Cada uno pide copias de una forma distinta."],
        ["Pon tus repetidas", "O pulsa «Rellenar solo» y lo hace por ti."],
        ["Llévate el premio", "Monedas, sobres o una carta especial."],
      ]}
    >
      <SbcBoard sbcs={SBCS} done={done} copies={copies} />
      <p className="text-[14px] text-white/50">
        Ojo: las copias que entregas desaparecen. También sirven para subir tus cromos de nivel en el álbum, así que elige bien.
      </p>
    </GameScreen>
  );
}
