import MissionsBoard from "@/components/game/objetivos/MissionsBoard";
import ObjPage, { Figure } from "@/components/game/objetivos/ObjPage";
import { objetivosOf } from "@/lib/game/objetivos-data";

export const metadata = { title: "Misiones" };

/** Misiones: las de hoy (con el cofre sorpresa) y la de la semana. */
export default async function MisionesPage() {
  const o = await objetivosOf();
  return (
    <ObjPage
      title="Misiones"
      text="Cada día hay misiones nuevas. Termínalas todas y se abre el cofre sorpresa. Además, cada semana hay una misión más grande."
      emoji="🎯"
      bola="objetivos"
      accent="linear-gradient(155deg,#7c3aed,#4c1d95)"
      aside={<Figure value={`${o.missionsDone}/${o.daily.quests.length}`} label="Hechas hoy" />}
    >
      <MissionsBoard key={`${o.daily.day}-${o.daily.quests.map((q) => q.done).join()}-${o.weekly.quest.done}`} daily={o.daily} weekly={o.weekly} />
    </ObjPage>
  );
}
