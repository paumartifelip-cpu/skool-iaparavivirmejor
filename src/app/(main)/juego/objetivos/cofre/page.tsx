import ObjPage, { BlockTitle, Card, INK, INK2, LINE, MUTE } from "@/components/game/objetivos/ObjPage";
import FreeChest from "@/components/rewards/coins/FreeChest";
import { objetivosOf } from "@/lib/game/objetivos-data";
import { CHEST_PRIZES, chestHours, serverTime } from "@/lib/rewards/coins";

export const metadata = { title: "Cofre gratis" };

/** Cofre gratis: el cofre para abrir y, debajo, qué puede salir y con qué probabilidad. */
export default async function CofrePage() {
  const o = await objetivosOf();
  const hours = chestHours();
  return (
    <ObjPage
      title="Cofre gratis"
      text={`Cada ${hours} horas tienes un cofre gratis. Ábrelo y te llevas monedas, un sobre o, con suerte, un personaje.`}
      emoji="🎁"
      accent="linear-gradient(155deg,#f59e0b,#b45309)"
    >
      {o.shopOpen ? (
        <FreeChest clean serverNow={serverTime()} readyAt={o.chest} prizes={CHEST_PRIZES} hours={hours} />
      ) : (
        <Card className="p-7">
          <p className="text-[22px] font-semibold" style={{ color: INK }}>
            Todavía está cerrado
          </p>
          <p className="mt-2 text-[16px]" style={{ color: INK2 }}>
            Se abre con el paso {o.shopStep} de los Primeros pasos. Después tendrás uno gratis cada {hours} horas.
          </p>
        </Card>
      )}

      <section className="mt-12">
        <BlockTitle>Qué puede salir</BlockTitle>
        <Card className="overflow-hidden">
          {CHEST_PRIZES.map((p, i) => (
            <div key={p.kind} className="flex items-center justify-between gap-4 px-6 py-5" style={{ borderTop: i ? `1px solid ${LINE}` : undefined }}>
              <div>
                <p className="text-[16px] font-semibold" style={{ color: INK }}>
                  {p.name}
                </p>
                <p className="mt-0.5 text-[14px]" style={{ color: MUTE }}>
                  {p.kind === "monedas" ? `De ${p.min} a ${p.max} monedas` : p.kind === "sobre" ? "Lo abres en Mis personajes" : "Un personaje del juego, directo a tu colección"}
                </p>
              </div>
              <span className="text-[22px] font-semibold tabular-nums" style={{ color: INK }}>
                {p.pct} %
              </span>
            </div>
          ))}
        </Card>
      </section>
    </ObjPage>
  );
}
