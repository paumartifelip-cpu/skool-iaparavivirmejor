import Link from "next/link";
import { comoSeAbre } from "@/components/game/como-se-abre";
import ObjPage, { Card, INK, INK2 } from "@/components/game/objetivos/ObjPage";
import FreeChest from "@/components/rewards/coins/FreeChest";
import { objetivosOf } from "@/lib/game/objetivos-data";
import { CHEST_PRIZES, chestHours, serverTime } from "@/lib/rewards/coins";
import Bola from "@/components/ui/Bola";

export const metadata = { title: "Cofre gratis" };

/** Cofre gratis: el cofre para abrir. (Pau, 17-12-2026: sin la lista «Qué puede salir».) */
export default async function CofrePage() {
  const o = await objetivosOf();
  const hours = chestHours();
  const abre = comoSeAbre(o.current, o.goals.find((g) => g.opens === "tienda")?.id);
  return (
    <ObjPage
      title="Cofre gratis"
      text={`Cada ${hours} horas tienes un cofre gratis. Ábrelo y te llevas monedas, un ataque extra para hoy, un protector de racha o, con suerte, un sobre.`}
      emoji="🎁"
      bola="o-cofre"
      accent="linear-gradient(155deg,#f59e0b,#b45309)"
    >
      {o.shopOpen ? (
        <FreeChest clean serverNow={serverTime()} readyAt={o.chest} prizes={CHEST_PRIZES} hours={hours} />
      ) : (
        <>
        {/* Móvil: qué hay que hacer para abrirlo y un botón que lleva allí */}
        <Card className="p-5 text-center sm:hidden">
          <Bola name="o-cofre" size={72} className="mx-auto block opacity-60 grayscale" />
          <p className="mt-3 text-[24px] font-bold leading-tight" style={{ color: INK }}>
            Aún está cerrado
          </p>
          <p className="mt-1.5 text-[17px]" style={{ color: INK2 }}>
            {abre.text}
          </p>
          <Link href={abre.href} className="mt-4 flex min-h-14 items-center justify-center rounded-full bg-[#111827] px-5 text-[17px] font-bold text-white">
            {abre.go}
          </Link>
        </Card>
        <Card className="p-7 max-sm:hidden">
          <p className="text-[22px] font-semibold" style={{ color: INK }}>
            Todavía está cerrado
          </p>
          <p className="mt-2 text-[16px]" style={{ color: INK2 }}>
            Se abre con el paso {o.shopStep} de los Primeros pasos. Después tendrás uno gratis cada {hours} horas.
          </p>
        </Card>
        </>
      )}

    </ObjPage>
  );
}
