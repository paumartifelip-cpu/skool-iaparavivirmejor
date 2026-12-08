import Link from "next/link";
import CoinText from "@/components/rewards/coins/CoinText";
import PassportLevels from "@/components/game/PassportLevels";
import { requireUser } from "@/lib/auth/auth";
import { passportView } from "@/lib/game/passport";
import { LEVEL_IDLE_DAYS, LEVEL_MAX, levelLabel, levelPrize, XP } from "@/lib/game/vm-rules";

export const metadata = { title: "Tu pasaporte" };

const two = (n: number) => String(n).padStart(2, "0");

/** Tu pasaporte: tu nivel (del 01 al 100), cómo se sube, el premio de cada nivel y el aviso si estás a punto de bajar. */
export default async function PasaportePage() {
  const user = await requireUser();
  const admin = user.role === "admin";
  const p = await passportView(user.id);
  const nextPrize = p.top ? null : levelPrize(p.level + 1);

  return (
    <div className="space-y-10">
      {/* La portada del pasaporte */}
      <section className="relative overflow-hidden rounded-[32px] p-7 ring-1 ring-white/15 sm:p-10" style={{ background: `linear-gradient(135deg, ${p.color}55, #0b1238 55%, #070a17)` }}>
        <span className="pointer-events-none absolute -right-10 -top-10 text-[220px] leading-none opacity-[.07]" aria-hidden>
          🌍
        </span>
        <div className="relative flex flex-wrap items-center gap-8">
          <div
            className="grid h-[150px] w-[150px] shrink-0 place-items-center rounded-[36px] text-center shadow-[0_30px_80px_-20px_rgba(0,0,0,.8)] ring-2 ring-white/25"
            style={{ background: `radial-gradient(circle at 30% 20%, ${p.color}, #101633 85%)` }}
          >
            <div>
              <p className="text-[12px] font-bold uppercase tracking-[.25em] text-white/70">Nivel</p>
              <p className="text-[64px] font-black leading-none tracking-[-0.05em] tabular-nums">{two(p.level)}</p>
              <p className="mt-1 text-[12px] text-white/60">de {LEVEL_MAX}</p>
            </div>
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-semibold uppercase tracking-[.22em] text-[#5eb0ff]">{p.emoji} Pasaporte de {user.name.split(" ")[0]}</p>
            <h1 className="mt-1 text-[36px] font-bold leading-[1.05] tracking-[-0.035em] sm:text-[46px]">
              {p.top ? "¡Has llegado al Nivel 100!" : `Vas por el ${levelLabel(p.level)}`}
            </h1>
            {!p.top && (
              <>
                <div className="mt-4 h-3 max-w-[520px] overflow-hidden rounded-full bg-white/10">
                  <span className="block h-full rounded-full transition-all" style={{ width: `${p.pct}%`, background: p.color }} />
                </div>
                <p className="mt-2 text-[15px] text-white/70">
                  Te faltan <b className="text-white">{p.left === 1 ? "1 punto" : `${p.left} puntos`}</b> para el {levelLabel(p.level + 1)}
                  {nextPrize && (
                    <>
                      {" "}
                      · premio: <CoinText text={nextPrize.emoji} /> {nextPrize.label}
                    </>
                  )}
                </p>
              </>
            )}
          </div>
        </div>
      </section>

      {/* Bajar de nivel: avisar antes y decir cómo pararlo */}
      {!admin && (p.warn || p.lostRecently) && (
        <Link href="/classroom" className="flex flex-wrap items-center justify-between gap-3 rounded-[22px] bg-[#ff9f0a]/15 px-6 py-4 ring-1 ring-[#ff9f0a]/45 transition hover:bg-[#ff9f0a]/20">
          <span className="text-[16px]">
            {p.lostRecently
              ? `📉 Has bajado del ${levelLabel(p.lostRecently)} por no aprender. Haz una lección y dejas de bajar.`
              : p.idleLeft > 0
                ? `⏳ Llevas ${p.idle} días sin hacer ninguna lección. Si llegas a ${LEVEL_IDLE_DAYS}, empiezas a bajar un nivel cada semana.`
                : `⚠️ Llevas ${p.idle} días sin aprender: cada semana bajas un nivel. Una lección lo para.`}
          </span>
          <span className="shrink-0 font-semibold">Hacer una lección →</span>
        </Link>
      )}

      {/* Cómo se sube */}
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ["📘", "Haz una lección", XP.lesson],
          ["🏆", "Gana una partida", XP.win + XP.played],
          ["🎮", "Juega una partida", XP.played],
          ["📅", "Entra cada día", XP.day],
        ].map(([emoji, what, n]) => (
          <div key={String(what)} className="flex items-center gap-3 rounded-[20px] bg-white/[.05] px-5 py-4 ring-1 ring-white/10">
            <span className="text-[28px]">{emoji}</span>
            <span className="flex-1 text-[15px]">{what}</span>
            <b className="text-[18px] tabular-nums text-[#30d158]">+{n}</b>
          </div>
        ))}
      </section>
      <p className="-mt-6 text-[14px] text-white/50">
        Lo que más sube es aprender. Si pasas {LEVEL_IDLE_DAYS} días sin hacer ninguna lección, bajas un nivel cada semana; los premios que ya has recogido no se pierden nunca.
      </p>

      <PassportLevels levels={p.levels} current={p.level} ready={p.ready} admin={admin} />
    </div>
  );
}
