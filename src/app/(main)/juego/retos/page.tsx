import ObjPage, { Figure, MUTE } from "@/components/game/objetivos/ObjPage";
import SbcBoard, { type Copy } from "@/components/rewards/club/SbcBoard";
import { requireUser } from "@/lib/auth/auth";
import { weekWindow } from "@/lib/rewards/coins";
import { db } from "@/lib/core/db";
import { SBCS } from "@/lib/rewards/sbc-rules";

export const metadata = { title: "Puzles" };

export default async function RetosPage() {
  const user = await requireUser();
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
    <ObjPage
      title="Puzles"
      text="Elige un puzle, entrega cartas repetidas de tus personajes y cámbialas por monedas o sobres."
      emoji="🧩"
      accent="linear-gradient(155deg,#06b6d4,#0369a1)"
      aside={<Figure value={`${done.length}/${SBCS.length}`} label="Hechos" />}
    >
      <SbcBoard sbcs={SBCS} done={done} copies={copies} />
      <p className="mt-6 text-[14px]" style={{ color: MUTE }}>
        Ojo: las copias repetidas que entregas desaparecen, así que elige bien.
      </p>
    </ObjPage>
  );
}
