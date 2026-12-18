import ObjPage, { Figure } from "@/components/game/objetivos/ObjPage";
import AchievementsGrid from "@/components/rewards/AchievementsGrid";
import Cerrado from "@/components/game/objetivos/Cerrado";
import { objetivosOf } from "@/lib/game/objetivos-data";

export const metadata = { title: "Logros" };

/** Logros: las medallas, primero las más cerca de conseguir. */
export default async function LogrosPage() {
  const o = await objetivosOf();
  return (
    <ObjPage
      title="Logros"
      text="Medallas por aprender, jugar, coleccionar, mantener la racha y ayudar en la comunidad. Todas dan monedas y muchas, además, sobres, protectores, ataques extra o insignias y marcos que no se pueden comprar. Muchas son secretas."
      emoji="🏅"
      bola="o-escudo"
      accent="linear-gradient(155deg,#10b981,#047857)"
      aside={o.logrosClosed ? undefined : <Figure value={`${o.earned.size}/${o.achievementsTotal}`} label="Conseguidas" />}
    >
      {o.logrosClosed ? <Cerrado bola="o-escudo" when={o.logrosClosed} /> : <AchievementsGrid stats={o.stats} earned={o.earned} />}
    </ObjPage>
  );
}
