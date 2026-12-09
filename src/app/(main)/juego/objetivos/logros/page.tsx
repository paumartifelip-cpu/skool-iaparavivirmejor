import ObjPage, { Figure } from "@/components/game/objetivos/ObjPage";
import AchievementsGrid from "@/components/rewards/AchievementsGrid";
import { objetivosOf } from "@/lib/game/objetivos-data";

export const metadata = { title: "Logros" };

/** Logros: las medallas, primero las más cerca de conseguir. */
export default async function LogrosPage() {
  const o = await objetivosOf();
  return (
    <ObjPage
      title="Logros"
      text="Medallas por aprender, coleccionar, mantener la racha y ayudar en la comunidad. Cada una da monedas. Algunas son secretas."
      aside={<Figure value={`${o.earned.size}/${o.achievementsTotal}`} label="Conseguidas" />}
    >
      <AchievementsGrid stats={o.stats} earned={o.earned} />
    </ObjPage>
  );
}
