import Link from "next/link";
import Coin from "@/components/rewards/coins/Coin";
import PassportLevels from "@/components/game/PassportLevels";
import { requireUser } from "@/lib/auth/auth";
import { passportView } from "@/lib/game/passport";
import { LEVEL_IDLE_DAYS, LEVEL_MAX, levelLabel, levelPrize, XP } from "@/lib/game/vm-rules";

export const metadata = { title: "Tu pasaporte" };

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
        {/* La portada del pasaporte: tu nivel como un trofeo y el siguiente premio a la vista */}
        <section className="flex flex-wrap items-center gap-8 rounded-[32px] p-7 ring-1 ring-black/10 sm:p-9" style={{ background: "#fff" }}>
          <div className="grid h-[150px] w-[150px] shrink-0 place-items-center rounded-[34px] bg-[#15171c] text-center text-white shadow-[0_24px_50px_-18px_rgba(0,0,0,.55)]">
            <div>
              <p className="text-[12px] font-black uppercase tracking-[.25em] text-[#ffcd2e]">Nivel</p>
              <p className="text-[70px] font-black leading-none tracking-[-0.05em] tabular-nums">{p.level}</p>
              <p className="mt-1 text-[12px] font-semibold text-white/55">de {LEVEL_MAX}</p>
            </div>
          </div>
          <div className="min-w-[240px] flex-1">
            <p className="text-[13px] font-black uppercase tracking-[.16em] text-[#0b57d0]">Pasaporte de {user.name.split(" ")[0]}</p>
            <h1 className="mt-1 text-[40px] font-black leading-[1.02] tracking-[-0.04em] sm:text-[52px]">
              {p.top ? "¡Nivel 100!" : `Nivel ${p.level}`}
            </h1>
            {!p.top && (
              <>
                <div className="mt-5 h-3 max-w-[520px] overflow-hidden rounded-full" style={{ background: "#e1e3e1" }}>
                  <span className="block h-full rounded-full bg-[#0b57d0] transition-all" style={{ width: `${Math.max(p.pct, 3)}%` }} />
                </div>
                <p className="mt-3 text-[16px] text-[#444746]">
                  Te faltan <b className="font-black text-[#1f1f1f]">{p.left === 1 ? "1 Paúnto" : `${p.left} Paúntos`}</b> para el {levelLabel(p.level + 1)}
                </p>
              </>
            )}
          </div>
          {nextPrize && (
            <div className="ps-sel w-[170px] shrink-0 overflow-hidden rounded-[22px] ring-1 ring-black/10" tabIndex={0} style={{ background: "#fff" }}>
              <div className="grid h-[104px] place-items-center text-[52px] leading-none" style={{ background: "#fff1c7" }}>
                {nextPrize.emoji === "🪙" ? <Coin size={56} /> : nextPrize.emoji}
              </div>
              <div className="px-3 py-3 text-center">
                <p className="text-[11px] font-black uppercase tracking-[.12em] text-[#0b57d0]">Siguiente premio</p>
                <p className="mt-1 text-[14px] font-bold leading-snug">{nextPrize.label}</p>
              </div>
            </div>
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
          <h2 className="text-[30px] font-black tracking-[-0.03em]">Cómo se ganan Paúntos</h2>
          <div className="mt-5 grid grid-cols-2 gap-4 lg:grid-cols-3">
            {[
              ["📘", "Haz una lección", XP.lesson],
              ["🏆", "Gana una partida", XP.win + XP.played],
              ["🎮", "Juega una partida", XP.played],
              ["📅", "Entra cada día", XP.day],
              ["⭐", "Te dan un Paúnto en la comunidad", XP.given],
              ["📤", "Compartes una publicación fuera", XP.share],
            ].map(([icon, what, n]) => (
              <div key={String(what)} tabIndex={0} className="ps-sel flex items-center gap-4 rounded-[22px] px-5 py-5 ring-1 ring-black/10" style={{ background: "#fff" }}>
                <span className="text-[34px] leading-none">{icon}</span>
                <span className="min-w-0">
                  <b className="block text-[30px] font-black leading-none tracking-[-0.03em] tabular-nums text-[#0b57d0]">+{n} <span className="text-[15px] tracking-normal">Paúntos</span></b>
                  <span className="mt-1 block text-[14px] font-semibold text-[#444746]">{what}</span>
                </span>
              </div>
            ))}
          </div>
          <p className="mt-3 text-[14px] text-[#444746]">
            Los Paúntos suben tu nivel del pasaporte, y lo que más da es aprender. Si pasas {LEVEL_IDLE_DAYS} días sin hacer ninguna lección, bajas un nivel cada semana; los premios que ya has recogido no se pierden nunca.
          </p>
        </section>

        <PassportLevels levels={p.levels} current={p.level} ready={p.ready} admin={admin} />
      </div>
    </div>
  );
}
