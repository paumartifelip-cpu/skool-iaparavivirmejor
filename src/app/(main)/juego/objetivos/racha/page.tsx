import { requireUser } from "@/lib/auth/auth";
import Coin from "@/components/rewards/coins/Coin";
import RescueButton from "@/components/rewards/coins/RescueButton";
import ObjPage, { BlockTitle, Card, INK, INK2, MUTE } from "@/components/game/objetivos/ObjPage";
import StreakEgg from "@/components/game/objetivos/StreakEgg";
import { schoolDay } from "@/lib/core/today";
import { objetivosOf } from "@/lib/game/objetivos-data";
import { eggStateOf, hatchedEggsOf } from "@/lib/game/streak-egg-server";
import { MAX_PROTECTORS, PROTECTOR_PRICE, protectorsOf } from "@/lib/game/vm-cards";
import { RESCUE_PRICE } from "@/lib/rewards/coins";

export const metadata = { title: "Racha" };

const ORANGE = "#e8590c";

/** Racha: los días seguidos, el huevo misterioso, el calendario de las últimas 5 semanas, el rescate y los protectores. */
export default async function RachaPage() {
  // Todo a la vez: lo común de Objetivos y lo propio de la racha (antes, lo segundo esperaba a lo primero)
  const me = await requireUser();
  const [o, protectors, eggState, hatched] = await Promise.all([
    objetivosOf(),
    protectorsOf(me.id),
    eggStateOf(me.id),
    hatchedEggsOf(me.id),
  ]);
  const active = new Set(o.streak.days);
  const today = new Date(schoolDay() + "T00:00:00Z");
  const monday = today.getTime() - ((today.getUTCDay() + 6) % 7) * 864e5;
  const cells = Array.from({ length: 35 }, (_, i) => new Date(monday - 28 * 864e5 + i * 864e5).toISOString().slice(0, 10));
  const todayKey = today.toISOString().slice(0, 10);
  const days = (n: number) => `${n} ${n === 1 ? "día" : "días"}`;

  return (
    <ObjPage
      title="Racha y huevo"
      text="Cada día que haces una lección o juegas una partida, tu racha sube y el huevo misterioso crece un poco más."
      emoji="🥚"
      accent="linear-gradient(155deg,#f97316,#c2410c)"
    >
      <div className="grid gap-4 sm:grid-cols-3">
        {[
          ["Racha actual", days(o.streak.current)],
          ["Tu mejor racha", days(o.streak.best)],
          ["Huevos abiertos", `${hatched.length}`],
        ].map(([l, v]) => (
          <Card key={l} className="p-6">
            <p className="text-[13px] font-medium uppercase tracking-[.12em]" style={{ color: MUTE }}>
              {l}
            </p>
            <p className="mt-2 text-[30px] font-semibold tracking-[-0.03em] tabular-nums" style={{ color: INK }}>
              {v}
            </p>
          </Card>
        ))}
      </div>

      {o.canRescue && (
        <Card className="mt-6 flex flex-wrap items-center justify-between gap-4 p-6" tone="#fef7e0">
          <div>
            <p className="text-[18px] font-semibold" style={{ color: INK }}>
              Ayer no entraste
            </p>
            <p className="mt-1 text-[15px]" style={{ color: INK2 }}>
              Rescátala y vuelves a tener {days(o.rescue!.streak)} seguidos sin perder la incubación del huevo.
            </p>
          </div>
          <RescueButton price={RESCUE_PRICE} canAfford={o.coins >= RESCUE_PRICE} streak={o.rescue!.streak} />
        </Card>
      )}

      <section className="mt-12">
        <BlockTitle right="Crece cada día · nunca sabes cuándo se abrirá">Tu huevo misterioso</BlockTitle>
        <Card className="overflow-hidden">
          <StreakEgg state={eggState} hatchedCount={hatched.length} />
        </Card>
        <p className="mt-3 text-[14px]" style={{ color: MUTE }}>
          Cada huevo es distinto: algunos se rompen pronto siendo pequeños y otros crecen muchísimo antes de abrirse y esconden premios épicos.
          Fíjate en su tamaño y en sus grietas. Si rompes la racha antes de que se abra, pierdes el progreso de incubación y empiezas con otro huevo.
        </p>
      </section>

      {hatched.length > 0 && (
        <section className="mt-10">
          <BlockTitle right={`${hatched.length} ${hatched.length === 1 ? "huevo abierto" : "huevos abiertos"}`}>Historial de eclosiones</BlockTitle>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {hatched.map((h) => (
              <Card key={h.n} className="flex items-center gap-3.5 p-4">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-[#fff6ec] text-[22px]">
                  {h.tier === "gigante" ? "🌟" : h.tier === "grande" ? "✨" : "🥚"}
                </span>
                <div>
                  <p className="text-[15px] font-semibold" style={{ color: INK }}>
                    {h.label} #{h.n + 1}
                  </p>
                  <p className="text-[13px]" style={{ color: MUTE }}>
                    {h.finishedAt.slice(0, 10).split("-").reverse().join("/")} · {h.rewardText}
                  </p>
                </div>
              </Card>
            ))}
          </div>
        </section>
      )}

      <section className="mt-12">
        <BlockTitle right="Últimas 5 semanas">Calendario</BlockTitle>
        <Card className="p-6 sm:p-8">
          <div className="grid max-w-[560px] grid-cols-7 gap-2">
            {["L", "M", "X", "J", "V", "S", "D"].map((w) => (
              <span key={w} className="text-center text-[12px] font-semibold" style={{ color: MUTE }}>
                {w}
              </span>
            ))}
            {cells.map((d) => {
              const on = active.has(d);
              return (
                <span
                  key={d}
                  title={`${Number(d.slice(8))}/${Number(d.slice(5, 7))}${on ? " · día de racha" : ""}`}
                  className={`grid aspect-square place-items-center rounded-xl text-[13px] tabular-nums ${on ? "font-semibold" : ""} ${d > todayKey ? "opacity-30" : ""}`}
                  style={{
                    ...(on ? { background: ORANGE, color: "#fff" } : { background: "#eef2f8", color: MUTE }),
                    ...(d === todayKey ? { outline: "2px solid #0a84ff", outlineOffset: 2 } : {}),
                  }}
                >
                  {Number(d.slice(8))}
                </span>
              );
            })}
          </div>
          <p className="mt-5 text-[14px]" style={{ color: MUTE }}>
            En naranja, los días que sumaste. Con borde azul, hoy.
          </p>
        </Card>
      </section>

      <section className="mt-12">
        <BlockTitle right={`Tienes ${protectors} de ${MAX_PROTECTORS} protectores`}>Cómo no perderla</BlockTitle>
        <div className="grid gap-4 md:grid-cols-3">
          {[
            ["Protectores", `Un protector salva tu racha automáticamente un día que fallas. Caben ${MAX_PROTECTORS}. Cuestan ${PROTECTOR_PRICE} monedas en la tienda y también salen en algunos niveles del pasaporte.`],
            ["Rescate", `Si te saltaste un solo día (ayer o anteayer), aparece aquí y la recuperas por ${RESCUE_PRICE} monedas.`],
            ["Racha en pareja", "Invita a alguien de tu equipo. Sube cada día que los dos hacéis algo; si uno falla, se rompe para los dos."],
          ].map(([t, x]) => (
            <Card key={t} className="p-6">
              <p className="text-[17px] font-semibold" style={{ color: INK }}>
                {t}
              </p>
              <p className="mt-2 text-[15px] leading-relaxed" style={{ color: INK2 }}>
                {x}
              </p>
            </Card>
          ))}
        </div>
        <p className="mt-4 flex items-center gap-1 text-[14px]" style={{ color: MUTE }}>
          Tienes {o.coins} <Coin size={13} />
        </p>
      </section>
    </ObjPage>
  );
}
