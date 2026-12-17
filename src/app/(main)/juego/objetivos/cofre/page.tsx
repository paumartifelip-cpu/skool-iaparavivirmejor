import Link from "next/link";
import { comoSeAbre } from "@/components/game/como-se-abre";
import { Plegable } from "@/components/game/Movil";
import ObjPage, { BlockTitle, Card, INK, INK2, LINE, MUTE } from "@/components/game/objetivos/ObjPage";
import FreeChest from "@/components/rewards/coins/FreeChest";
import { objetivosOf } from "@/lib/game/objetivos-data";
import { CHEST_PRIZES, chestHours, serverTime } from "@/lib/rewards/coins";
import Bola from "@/components/ui/Bola";

export const metadata = { title: "Cofre gratis" };

/** Cofre gratis: el cofre para abrir y, debajo, qué puede salir y con qué probabilidad. */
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

      <section className="mt-12 max-sm:mt-4">
        <Plegable plain thin title="Qué puede salir">
        <div className="max-sm:hidden"><BlockTitle>Qué puede salir</BlockTitle></div>
        <Card className="overflow-hidden">
          {CHEST_PRIZES.map((p, i) => (
            <div key={p.kind} className="flex items-center justify-between gap-4 px-6 py-5 max-sm:px-4 max-sm:py-3" style={{ borderTop: i ? `1px solid ${LINE}` : undefined }}>
              <div>
                <p className="text-[16px] font-semibold" style={{ color: INK }}>
                  {p.emoji} {p.name}
                </p>
                <p className="mt-0.5 text-[14px] max-sm:hidden" style={{ color: MUTE }}>
                  {p.hint}
                </p>
              </div>
              <span className="text-[22px] font-semibold tabular-nums max-sm:shrink-0" style={{ color: INK }}>
                {p.pct} %
              </span>
            </div>
          ))}
        </Card>
        </Plegable>
      </section>
    </ObjPage>
  );
}
