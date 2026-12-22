import Link from "next/link";
import { Plegable } from "@/components/game/Movil";
import { requireUser } from "@/lib/auth/auth";
import Coin from "@/components/rewards/coins/Coin";
import RescueButton from "@/components/rewards/coins/RescueButton";
import ObjPage, { BlockTitle, Card, INK, INK2, MUTE } from "@/components/game/objetivos/ObjPage";
import StreakEgg from "@/components/game/objetivos/StreakEgg";
import { nextSchoolDay, SCHOOL_TZ, schoolDay } from "@/lib/core/today";
import { validTimeZone } from "@/lib/community/next-class";
import { cookies } from "next/headers";
import { objetivosOf } from "@/lib/game/objetivos-data";
import { eggStateOf, hatchedEggsOf } from "@/lib/game/streak-egg-server";
import { MAX_PROTECTORS, PROTECTOR_PRICE, protectorsOf } from "@/lib/game/vm-cards";
import { RESCUE_PRICE } from "@/lib/rewards/coins";
import Bola from "@/components/ui/Bola";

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
  // Su día cambia a medianoche de España: a quien vive en América se le dice a qué hora es allí
  const tz = validTimeZone((await cookies()).get("tz")?.value);
  const clock = (zone: string) => new Intl.DateTimeFormat("es-ES", { timeZone: zone, hour: "numeric", minute: "2-digit" }).format(nextSchoolDay());
  const change = tz && clock(tz) !== clock(SCHOOL_TZ) ? clock(tz) : null;
  const days = (n: number) => `${n} ${n === 1 ? "día" : "días"}`;

  return (
    <ObjPage
      title="Racha y huevo"
      text="Cada día que entras en la escuela, tu racha sube y el huevo misterioso crece un poco más."
      emoji="🥚"
      bola="o-racha"
      accent="linear-gradient(155deg,#f97316,#c2410c)"
    >
      {/* Móvil: tu racha en grande y lo que hay que hacer hoy */}
      <Card className="p-5 text-center sm:hidden">
        <p className="text-[34px] font-bold leading-tight tracking-[-0.03em]" style={{ color: INK }}>
          <Bola name="o-racha" size={40} className="-my-1 mr-1 align-middle" />
          {days(o.streak.current)}
        </p>
        <p className="mt-0.5 text-[16px]" style={{ color: INK2 }}>
          Tu mejor racha: {days(o.streak.best)}
        </p>
        {active.has(todayKey) ? (
          <p className="mt-3 text-[17px] font-semibold text-[#16a34a]">✓ Hoy ya cuenta</p>
        ) : (
          <Link href="/classroom" className="mt-4 flex min-h-14 items-center justify-center rounded-full bg-[#e8590c] px-5 text-[17px] font-bold text-white">
            Hacer una lección hoy
          </Link>
        )}
      </Card>
      <div className="grid gap-4 max-sm:hidden sm:grid-cols-3">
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

      {change && (
        <p className="mt-4 rounded-2xl bg-[#fff1e8] px-5 py-4 text-[17px] leading-snug text-[#7a2e05]">
          Para tu racha, el día nuevo empieza a las <b>{change}</b> de tu hora (medianoche en España).
        </p>
      )}

      {o.canRescue && (
        <Card className="mt-6 max-sm:mt-4 max-sm:p-5 flex flex-wrap items-center justify-between gap-4 p-6" tone="#fef7e0">
          <div>
            <p className="text-[18px] font-semibold" style={{ color: INK }}>
              Ayer no entraste
            </p>
            <p className="mt-1 text-[15px]" style={{ color: INK2 }}>
              Rescátala y vuelves a tener {days(o.rescue!.streak)} seguidos<span className="max-sm:hidden"> sin perder la incubación del huevo</span>.
            </p>
          </div>
          <RescueButton price={RESCUE_PRICE} canAfford={o.coins >= RESCUE_PRICE} streak={o.rescue!.streak} />
        </Card>
      )}

      <section className="mt-12 max-sm:mt-4">
        <div className="max-sm:hidden"><BlockTitle right="Crece cada día · nunca sabes cuándo se abrirá">Tu huevo misterioso</BlockTitle></div>
        <Card className="overflow-hidden">
          <StreakEgg state={eggState} hatchedCount={hatched.length} />
        </Card>
        <p className="mt-3 text-[14px] max-sm:hidden" style={{ color: MUTE }}>
          Cada huevo es distinto: algunos se rompen pronto siendo pequeños y otros crecen muchísimo antes de abrirse y esconden premios épicos.
          Fíjate en su tamaño y en sus grietas. Si rompes la racha antes de que se abra, pierdes el progreso de incubación y empiezas con otro huevo.
        </p>
      </section>

      {hatched.length > 0 && (
        <section className="mt-10 max-sm:mt-2.5">
          <Plegable plain thin title="Huevos abiertos" note={`${hatched.length}`}>
          <div className="max-sm:hidden"><BlockTitle right={`${hatched.length} ${hatched.length === 1 ? "huevo abierto" : "huevos abiertos"}`}>Historial de eclosiones</BlockTitle></div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {hatched.map((h) => (
              <Card key={h.n} className="flex items-center gap-3.5 p-4">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-[#fff6ec] text-[22px]">
                  <Bola name={h.tier === "gigante" ? "o-trofeo" : h.tier === "grande" ? "o-sobre-oro" : "o-sobre"} size={32} />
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
          </Plegable>
        </section>
      )}

      <section className="mt-12 max-sm:mt-2.5">
        <Plegable plain thin title="Calendario" note="Últimas 5 semanas">
        <div className="max-sm:hidden"><BlockTitle right="Últimas 5 semanas">Calendario</BlockTitle></div>
        <Card className="p-6 max-sm:p-4 sm:p-8">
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
        </Plegable>
      </section>

      <section className="mt-12 max-sm:mt-2.5">
        <Plegable plain thin title="Cómo no perderla" note={`Tienes ${protectors} de ${MAX_PROTECTORS} protectores`}>
        <div className="max-sm:hidden"><BlockTitle right={`Tienes ${protectors} de ${MAX_PROTECTORS} protectores`}>Cómo no perderla</BlockTitle></div>
        <div className="grid gap-4 md:grid-cols-3">
          {[
            ["Protectores", `Un protector salva tu racha un día que fallas: se gasta solo al volver a entrar. Caben ${MAX_PROTECTORS}. Cuestan ${PROTECTOR_PRICE} monedas en la tienda y también salen en algunos niveles del pasaporte.`],
            ["Rescate", `Si te saltaste un solo día (ayer), aparece aquí y la recuperas por ${RESCUE_PRICE} monedas.`],
            ["Racha en pareja", "Invita a alguien de tu equipo. Sube cada día que los dos hacéis algo; si uno falla, se rompe para los dos."],
          ].map(([t, x]) => (
            <Card key={t} className="p-6 max-sm:p-4">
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
        </Plegable>
      </section>
    </ObjPage>
  );
}
