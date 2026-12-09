import Coin from "@/components/rewards/coins/Coin";
import RescueButton from "@/components/rewards/coins/RescueButton";
import ObjPage, { BlockTitle, Card, INK, INK2, MUTE } from "@/components/game/objetivos/ObjPage";
import { schoolDay } from "@/lib/core/today";
import { objetivosOf } from "@/lib/game/objetivos-data";
import { MAX_PROTECTORS, PROTECTOR_PRICE, protectorsOf } from "@/lib/game/vm-cards";
import { RESCUE_PRICE } from "@/lib/rewards/coins";
import StreakTemple, { TempleScene } from "@/components/game/objetivos/StreakTemple";
import { TEMPLE_PIECES, TEMPLES, templeAt, templeGiftText } from "@/lib/game/temples";
import { giftNames, templesOf } from "@/lib/game/temples-server";

export const metadata = { title: "Racha" };

const ORANGE = "#e8590c";

/** Racha: los días seguidos, el calendario de las últimas 5 semanas, el rescate y los protectores. */
export default async function RachaPage() {
  const o = await objetivosOf();
  const [protectors, collection] = await Promise.all([protectorsOf(o.user.id), templesOf(o.user.id)]);
  // El que se está levantando (o el que se acaba de terminar hoy) y su premio
  const doneToday = o.streak.current > 0 && o.streak.current % TEMPLE_PIECES === 0;
  const building = templeAt(doneToday ? Math.max(0, collection.length - 1) : collection.length);
  const gift = (n: number) => {
    const t = templeAt(n);
    return templeGiftText(t.gift, giftNames(t.gift));
  };
  const builtOf = (id: string) => collection.filter((c) => c.id === id);
  const active = new Set(o.streak.days);
  const today = new Date(schoolDay() + "T00:00:00Z");
  const monday = today.getTime() - ((today.getUTCDay() + 6) % 7) * 864e5;
  const cells = Array.from({ length: 35 }, (_, i) => new Date(monday - 28 * 864e5 + i * 864e5).toISOString().slice(0, 10));
  const todayKey = today.toISOString().slice(0, 10);
  const days = (n: number) => `${n} ${n === 1 ? "día" : "días"}`;

  return (
    <ObjPage
      title="Racha"
      text="Cada día que haces una lección o juegas una partida, tu racha sube un día. Si un día no haces nada, se rompe."
    >
      <div className="grid gap-4 sm:grid-cols-3">
        {[
          ["Racha actual", days(o.streak.current)],
          ["Tu mejor racha", days(o.streak.best)],
          ["Protectores", `${protectors} de ${MAX_PROTECTORS}`],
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
              Rescátala y vuelves a tener {days(o.rescue!.streak)} seguidos.
            </p>
          </div>
          <RescueButton price={RESCUE_PRICE} canAfford={o.coins >= RESCUE_PRICE} streak={o.rescue!.streak} />
        </Card>
      )}

      <section className="mt-12">
        <BlockTitle right={`Una pieza por día · ${TEMPLE_PIECES} días = un templo`}>Tu templo</BlockTitle>
        <Card className="overflow-hidden">
          <StreakTemple streak={o.streak.current} built={collection.length} giftLabel={gift(doneToday ? Math.max(0, collection.length - 1) : collection.length)} />
        </Card>
        <p className="mt-3 text-[14px]" style={{ color: MUTE }}>
          Cada día de racha pones una pieza. Si la racha se rompe, el {building.name} se viene abajo y vuelves a empezarlo; los que ya terminaste se quedan
          en tu colección para siempre. Para no perderla están los protectores y el rescate.
        </p>
      </section>

      <section className="mt-12">
        <BlockTitle right={`${collection.length} ${collection.length === 1 ? "templo terminado" : "templos terminados"}`}>Tu colección de templos</BlockTitle>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {TEMPLES.map((t, i) => {
            const mine = builtOf(t.id);
            const have = mine.length > 0;
            const isNext = !have && i === collection.length % TEMPLES.length && collection.length < TEMPLES.length;
            return (
              <Card key={t.id} className="overflow-hidden">
                <div className="relative" style={have || isNext ? undefined : { opacity: 0.55, filter: "saturate(.6)" }}>
                  <TempleScene theme={t.theme} placed={TEMPLE_PIECES} uid={t.id} rig={false} label={t.name} />
                  {have && mine.length > 1 && (
                    <span className="absolute right-3 top-3 rounded-full bg-white/90 px-2.5 py-1 text-[12px] font-bold" style={{ color: INK }}>
                      ×{mine.length}
                    </span>
                  )}
                </div>
                <div className="p-5">
                  <p className="text-[12px] font-semibold uppercase tracking-[.12em]" style={{ color: have ? "#1e8e3e" : isNext ? "#e8590c" : MUTE }}>
                    {have ? `Terminado · ${mine[0].finishedAt.slice(0, 10).split("-").reverse().join("/")}` : isNext ? "El siguiente" : `Templo ${i + 1}`}
                  </p>
                  <p className="mt-1 text-[18px] font-semibold" style={{ color: INK }}>
                    {t.name}
                  </p>
                  <p className="mt-1 text-[14px] leading-snug" style={{ color: INK2 }}>
                    {have ? "Te llevaste: " : "Premio: "}
                    {gift(i)}
                  </p>
                </div>
              </Card>
            );
          })}
        </div>
        <p className="mt-3 text-[14px]" style={{ color: MUTE }}>
          Después del Templo de Zeus la colección vuelve a empezar (Templo de Atenea II…) y cada templo nuevo da {templeGiftText(templeAt(TEMPLES.length).gift)}.
        </p>
      </section>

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
                    ...(on ? { background: ORANGE, color: "#fff" } : { background: "#f0f4f9", color: MUTE }),
                    ...(d === todayKey ? { outline: "2px solid #0b57d0", outlineOffset: 2 } : {}),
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
        <BlockTitle>Cómo no perderla</BlockTitle>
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
