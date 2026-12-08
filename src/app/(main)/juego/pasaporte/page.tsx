import Link from "next/link";
import CoinText from "@/components/rewards/coins/CoinText";
import PassportLevels from "@/components/game/PassportLevels";
import { requireUser } from "@/lib/auth/auth";
import { passportView } from "@/lib/game/passport";
import { LEVEL_IDLE_DAYS, LEVEL_MAX, levelLabel, levelPrize, XP } from "@/lib/game/vm-rules";

export const metadata = { title: "Tu pasaporte" };

const two = (n: number) => String(n).padStart(2, "0");

/** Colores claros para lo que hay dentro (el tema oscuro del juego los cambia por blancos). */
const LIGHT = {
  background: "#f8fafd",
  color: "#1f1f1f",
  "--color-page": "#f0f4f9",
  "--color-ink": "#1f1f1f",
  "--color-ink-2": "#444746",
  "--color-mute": "#747775",
  "--color-line": "#dde3ea",
} as React.CSSProperties;

/** Tu pasaporte: tu nivel (del 01 al 100), cómo se sube, el premio de cada nivel y el aviso si estás a punto de bajar. */
export default async function PasaportePage() {
  const user = await requireUser();
  const admin = user.role === "admin";
  const p = await passportView(user.id);
  const nextPrize = p.top ? null : levelPrize(p.level + 1);

  return (
    // El pasaporte va en claro (estilo Google), aunque el resto del Juego siga oscuro. Los fondos van en «style»
    // porque el tema oscuro del juego (.game-dark en globals.css) cambia las clases bg-white, bg-[#f…] y bg-[#e…].
    <div
      className="relative left-1/2 -mb-8 w-screen -translate-x-1/2 text-[#1f1f1f] md:-mb-10"
      style={LIGHT}
    >
      <div className="mx-auto max-w-[1120px] space-y-10 px-5 pb-16 pt-10">
        {/* La portada del pasaporte */}
        <section className="rounded-[28px] border border-[#dde3ea] p-7 sm:p-10" style={{ background: "#fff" }}>
          <p className="text-[14px] font-medium text-[#444746]">Pasaporte de {user.name.split(" ")[0]}</p>
          <div className="mt-2 flex flex-wrap items-baseline gap-x-3">
            <h1 className="text-[44px] font-semibold leading-none tracking-[-0.03em] tabular-nums sm:text-[56px]">
              {p.top ? "Nivel 100" : `Nivel ${two(p.level)}`}
            </h1>
            <span className="text-[18px] text-[#444746]">{p.top ? "¡Has llegado arriba del todo!" : `de ${LEVEL_MAX}`}</span>
          </div>
          {!p.top && (
            <>
              <div className="mt-6 h-2 max-w-[560px] overflow-hidden rounded-full" style={{ background: "#e1e3e1" }}>
                <span className="block h-full rounded-full bg-[#0b57d0] transition-all" style={{ width: `${p.pct}%` }} />
              </div>
              <p className="mt-3 text-[15px] text-[#444746]">
                Te faltan <b className="font-semibold text-[#1f1f1f]">{p.left === 1 ? "1 punto" : `${p.left} puntos`}</b> para el {levelLabel(p.level + 1)}
                {nextPrize && (
                  <>
                    {" "}
                    · Premio: <CoinText text={nextPrize.emoji} /> {nextPrize.label}
                  </>
                )}
              </p>
            </>
          )}
        </section>

        {/* Bajar de nivel: avisar antes y decir cómo pararlo */}
        {!admin && (p.warn || p.lostRecently) && (
          <Link
            href="/classroom"
            className="flex flex-wrap items-center justify-between gap-3 rounded-[20px] px-6 py-4 text-[#7a4100] transition hover:opacity-90"
            style={{ background: "#fef7e0" }}
          >
            <span className="text-[15px]">
              {p.lostRecently
                ? `Has bajado del ${levelLabel(p.lostRecently)} por no aprender. Haz una lección y dejas de bajar.`
                : p.idleLeft > 0
                  ? `Llevas ${p.idle} días sin hacer ninguna lección. Si llegas a ${LEVEL_IDLE_DAYS}, empiezas a bajar un nivel cada semana.`
                  : `Llevas ${p.idle} días sin aprender: cada semana bajas un nivel. Una lección lo para.`}
            </span>
            <span className="shrink-0 font-semibold">Hacer una lección →</span>
          </Link>
        )}

        {/* Cómo se sube */}
        <section>
          <h2 className="text-[22px] font-semibold tracking-[-0.01em]">Cómo se sube</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ["Haz una lección", XP.lesson],
              ["Gana una partida", XP.win + XP.played],
              ["Juega una partida", XP.played],
              ["Entra cada día", XP.day],
            ].map(([what, n]) => (
              <div key={String(what)} className="flex items-center justify-between gap-3 rounded-[16px] border border-[#dde3ea] px-5 py-4" style={{ background: "#fff" }}>
                <span className="text-[15px]">{what}</span>
                <b className="text-[15px] font-semibold tabular-nums text-[#0b57d0]">+{n}</b>
              </div>
            ))}
          </div>
          <p className="mt-3 text-[14px] text-[#444746]">
            Lo que más sube es aprender. Si pasas {LEVEL_IDLE_DAYS} días sin hacer ninguna lección, bajas un nivel cada semana; los premios que ya has recogido no se pierden nunca.
          </p>
        </section>

        <PassportLevels levels={p.levels} current={p.level} ready={p.ready} admin={admin} />
      </div>
    </div>
  );
}
