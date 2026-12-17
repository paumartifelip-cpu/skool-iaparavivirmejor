import ObjPage, { Figure, MUTE } from "@/components/game/objetivos/ObjPage";
import SbcBoard, { type Copy } from "@/components/rewards/club/SbcBoard";
import { requireUser } from "@/lib/auth/auth";
import { weekWindow } from "@/lib/rewards/coins";
import { db } from "@/lib/core/db";
import { SBCS } from "@/lib/rewards/sbc-rules";
import { ABILITIES, GAME_CHAR, KIND_NAME } from "@/lib/game/vm-rules";

export const metadata = { title: "Puzles" };

export default async function RetosPage() {
  const user = await requireUser();
  const week = weekWindow().key;
  const [claims, rows] = (await Promise.all([
    db.prepare("SELECT sbc_id FROM sbc_claims WHERE user_id = ? AND period IN (?, 'siempre')").all(user.id, week),
    db
    .prepare(
      `SELECT u.card_id, k.name, k.image, k.focus, k.rarity, u.copies
       FROM user_cards u JOIN cards k ON k.id = u.card_id
       WHERE u.user_id = ? AND u.copies > 0 AND k.active = 1 AND k.course_id IS NULL
       ORDER BY u.copies DESC`,
    )
    .all(user.id),
  ])) as [{ sbc_id: string }[], { card_id: string; name: string; image: string | null; focus: number; rarity: string; copies: number }[]];
  const done = claims.map((r) => r.sbc_id);

  const copies: Copy[] = rows
    .filter((r) => GAME_CHAR[r.card_id])
    .map((r) => {
      const g = GAME_CHAR[r.card_id];
      return {
        card_id: r.card_id,
        name: r.name,
        image: r.image,
        focus: r.focus,
        rarity: g.tier,
        family: KIND_NAME[ABILITIES[g.ability].kind],
        copies: r.copies,
      };
    });

  return (
    <ObjPage
      title="Puzles"
      text="Cuando te salen personajes del juego repetidos en sobres, se guardan aquí en tu montón de repetidas. Intercámbialos por monedas o sobres nuevos."
      emoji="🧩"
      bola="o-lote"
      accent="linear-gradient(155deg,#06b6d4,#0369a1)"
      aside={<Figure value={`${done.length}/${SBCS.length}`} label="Hechos" />}
    >
      <SbcBoard sbcs={SBCS} done={done} copies={copies} />
      <p className="mt-6 text-[14px] max-sm:hidden" style={{ color: MUTE }}>
        Solo cuentan tus copias sobrantes de personajes del juego (tu personaje original nunca se pierde). Los cromos del álbum son únicos y no entran en Puzles.
      </p>
    </ObjPage>
  );
}
