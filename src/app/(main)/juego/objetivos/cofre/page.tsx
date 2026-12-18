import Cerrado from "@/components/game/objetivos/Cerrado";
import ObjPage from "@/components/game/objetivos/ObjPage";
import FreeChest from "@/components/rewards/coins/FreeChest";
import { objetivosOf } from "@/lib/game/objetivos-data";
import { CHEST_PRIZES, chestHours, serverTime } from "@/lib/rewards/coins";

export const metadata = { title: "Cofre gratis" };

/** Cofre gratis: el cofre para abrir. (Pau, 17-12-2026: sin la lista «Qué puede salir».) */
export default async function CofrePage() {
  const o = await objetivosOf();
  const hours = chestHours();
  return (
    <ObjPage
      title="Cofre gratis"
      text={`Cada ${hours} horas tienes un cofre gratis. Ábrelo y te llevas monedas, un ataque extra para hoy, un protector de racha o, con suerte, un sobre.`}
      emoji="🎁"
      bola="o-cofre"
      accent="linear-gradient(155deg,#f59e0b,#b45309)"
    >
      {o.hoyClosed ? <Cerrado bola="o-cofre" when={o.hoyClosed} /> : <FreeChest clean serverNow={serverTime()} readyAt={o.chest} prizes={CHEST_PRIZES} hours={hours} />}

    </ObjPage>
  );
}
