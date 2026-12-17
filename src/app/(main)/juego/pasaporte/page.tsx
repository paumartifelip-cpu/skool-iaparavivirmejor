import Link from "next/link";
import PassportLevels from "@/components/game/PassportLevels";
import { requireUser } from "@/lib/auth/auth";
import { passportView } from "@/lib/game/passport";
import { ACTIVE_WEEK_DAYS, LEVEL_MAX, levelLabel, levelPrize, XP } from "@/lib/game/vm-rules";
import { EmojiIcon } from "@/components/ui/EmojiText";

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
      className="relative left-1/2 -mb-8 w-screen -translate-x-1/2 text-[#1f1f1f] max-sm:-mb-28 md:-mb-10"
      style={LIGHT}
    >
      <div className="mx-auto max-w-[1120px] space-y-10 px-5 pb-16 pt-10 max-sm:flex max-sm:flex-col max-sm:gap-4 max-sm:space-y-0 max-sm:px-4 max-sm:pb-28 max-sm:pt-4">
        {/* La portada del pasaporte: tu nivel como un trofeo y el siguiente premio a la vista */}
        <section className="flex flex-wrap items-center gap-8 rounded-[32px] p-7 max-sm:flex-nowrap max-sm:gap-4 max-sm:rounded-[24px] max-sm:p-4 ring-1 ring-black/10 sm:p-9" style={{ background: "#fff" }}>
          <div className="max-sm:h-[96px] max-sm:w-[96px] max-sm:rounded-[24px] grid h-[150px] w-[150px] shrink-0 place-items-center rounded-[34px] bg-[#15171c] text-center text-white shadow-[0_24px_50px_-18px_rgba(0,0,0,.55)]">
            <div>
              <p className="text-[12px] font-black uppercase tracking-[.25em] text-[#ffcd2e] max-sm:tracking-normal">Nivel</p>
              <p className="max-sm:!text-[32px] text-[70px] font-black leading-none tracking-[-0.05em] tabular-nums">{p.level}</p>
              <p className="mt-1 text-[12px] font-semibold text-white/55 max-sm:hidden">de {LEVEL_MAX}</p>
            </div>
          </div>
          <div className="min-w-[240px] flex-1 max-sm:min-w-0">
            <p className="text-[13px] font-black uppercase tracking-[.16em] text-[#0b57d0] max-sm:hidden">Pasaporte de {user.name.split(" ")[0]}</p>
            <h1 className="mt-1 text-[40px] max-sm:mt-0 max-sm:!text-[26px] max-sm:!font-normal font-black leading-[1.02] tracking-[-0.04em] sm:text-[52px]">
              <span className="sm:hidden">Tu pasaporte</span>
              <span className="max-sm:hidden">{p.top ? "¡Nivel 100!" : `Nivel ${p.level}`}</span>
            </h1>
            {!p.top && (
              <>
                <div className="mt-5 max-sm:mt-2.5 h-3 max-w-[520px] overflow-hidden rounded-full" style={{ background: "#e1e3e1" }}>
                  <span className="block h-full rounded-full bg-[#0b57d0] transition-all" style={{ width: `${Math.max(p.pct, 3)}%` }} />
                </div>
                <p className="mt-3 max-sm:mt-2 max-sm:!text-[17px] max-sm:leading-snug text-[16px] text-[#444746]">
                  Te faltan <b className="font-black text-[#1f1f1f]">{p.left === 1 ? "1 Paúnto" : `${p.left} Paúntos`}</b> para el {levelLabel(p.level + 1)}{nextPrize && <span className="sm:hidden">: ganas {nextPrize.label}</span>}
                </p>
              </>
            )}
            {/* Pau, 17-12-2026: abajo del todo quedaba cortado y no se entendía. Aquí, entero y a la vista. */}
            <p className="mt-2 text-[15px] leading-snug text-[#0d652d] sm:hidden">Tu nivel nunca baja: lo que ganas es tuyo para siempre.</p>
          </div>
          {nextPrize && (
            <div className="max-sm:hidden ps-sel w-[170px] shrink-0 overflow-hidden rounded-[22px] ring-1 ring-black/10" tabIndex={0} style={{ background: "#fff" }}>
              <div className="grid h-[104px] place-items-center text-[52px] leading-none" style={{ background: "#fff1c7" }}>
                <EmojiIcon emoji={nextPrize.emoji} size={72} fallback="o-sobre-oro" />
              </div>
              <div className="px-3 py-3 text-center">
                <p className="text-[11px] font-black uppercase tracking-[.12em] text-[#0b57d0]">Siguiente premio</p>
                <p className="mt-1 text-[14px] font-bold leading-snug">{nextPrize.label}</p>
              </div>
            </div>
          )}
        </section>

        {/* La semana activa: lecciones en 3 días distintos de la semana → Paúntos extra y un sobre */}
        {!admin && (
          <Link
            href="/classroom"
            className="flex flex-wrap items-center justify-between gap-4 rounded-[20px] px-6 py-4 max-sm:order-3 max-sm:gap-3 max-sm:px-4 transition hover:opacity-90"
            style={{ background: p.weekDone ? "#e6f4ea" : "#fef7e0", color: p.weekDone ? "#0d652d" : "#7a4100" }}
          >
            <span className="flex items-center gap-4 max-sm:flex-col max-sm:items-start max-sm:gap-2.5">
              <span className="flex gap-1.5 max-sm:hidden" aria-hidden>
                {Array.from({ length: ACTIVE_WEEK_DAYS }, (_, i) => (
                  <span key={i} className="grid h-8 w-8 place-items-center rounded-full text-[15px] font-black" style={{ background: i < p.week ? (p.weekDone ? "#1e8e3e" : "#f29900") : "rgba(0,0,0,.08)", color: "#fff" }}>
                    {i < p.week ? "✓" : ""}
                  </span>
                ))}
              </span>
              <span className="text-[15px]">
                {p.weekDone ? (
                  <>
                    <b>¡Semana activa conseguida!</b> +{XP.week} Paúntos y un sobre.<span className="max-sm:hidden"> El lunes empieza otra.</span>
                  </>
                ) : (
                  <>
                    <span className="sm:hidden">
                      Aprende {ACTIVE_WEEK_DAYS} días esta semana y <b>ganas un sobre</b>. Llevas {p.week}.
                    </span>
                    <span className="max-sm:hidden">
                    <b>Semana activa: {p.week} de {ACTIVE_WEEK_DAYS} días.</b> Haz lecciones en {ACTIVE_WEEK_DAYS} días distintos esta semana y te llevas +{XP.week} Paúntos y un sobre.
                    </span>
                  </>
                )}
              </span>
            </span>
            {!p.weekDone && <span className="shrink-0 font-semibold max-sm:flex max-sm:min-h-12 max-sm:w-full max-sm:items-center max-sm:justify-center max-sm:rounded-full max-sm:bg-[#0a84ff] max-sm:text-[17px] max-sm:text-[#fff]">Hacer una lección<span className="max-sm:hidden"> →</span></span>}
          </Link>
        )}

        {/* Cómo se sube. En el móvil, a la vista y arriba (antes iba plegado al final y no se veía: Pau, 17-12-2026) */}
        <section className="max-sm:order-2">
          <h2 className="text-[30px] font-black tracking-[-0.03em] max-sm:!text-[19px] max-sm:font-semibold max-sm:tracking-normal">Cómo se ganan Paúntos</h2>
          <div className="mt-5 grid grid-cols-2 gap-4 max-sm:mt-2 max-sm:grid-cols-1 max-sm:gap-0 max-sm:overflow-hidden max-sm:rounded-[20px] max-sm:bg-white max-sm:ring-1 max-sm:ring-black/10 lg:grid-cols-3">
            {[
              ["📘", "Haz una lección", XP.lesson],
              ["🏆", "Gana una partida", XP.win + XP.played],
              ["🎮", "Juega una partida", XP.played],
              ["📅", "Entra cada día", XP.day],
              ["🗓️", `Semana activa (lecciones ${ACTIVE_WEEK_DAYS} días de la semana)`, XP.week],
              ["⭐", "Te dan un Paúnto en la comunidad", XP.given],
              ["📤", "Compartes una publicación fuera", XP.share],
            ].map(([icon, what, n]) => (
              <div key={String(what)} tabIndex={0} className="ps-sel flex items-center gap-4 rounded-[22px] px-5 py-5 ring-1 ring-black/10 max-sm:rounded-none max-sm:px-4 max-sm:py-2.5 max-sm:ring-0 max-sm:[&+&]:border-t max-sm:[&+&]:border-black/[.07]" style={{ background: "#fff" }}>
                <EmojiIcon emoji={String(icon)} size={44} fallback="comunidad" className="max-sm:hidden" />
                {/* Móvil: «Haz una lección ······ +10» en una fila */}
                <span className="min-w-0 max-sm:flex max-sm:flex-1 max-sm:items-center max-sm:justify-between max-sm:gap-3">
                  <b className="block max-sm:order-2 max-sm:shrink-0 max-sm:!text-[17px] max-sm:font-bold text-[30px] font-black leading-none tracking-[-0.03em] tabular-nums text-[#0b57d0]">+{n} <span className="text-[15px] tracking-normal max-sm:hidden">Paúntos</span></b>
                  <span className="mt-1 block text-[14px] font-semibold text-[#444746] max-sm:mt-0 max-sm:!text-[16px] max-sm:font-normal max-sm:leading-snug max-sm:text-[#1f1f1f]">{what}</span>
                </span>
              </div>
            ))}
          </div>
          <p className="mt-3 text-[14px] text-[#444746] max-sm:hidden">
            Los Paúntos suben tu nivel del pasaporte, y lo que más da es aprender. Tu nivel nunca baja: lo que ganas es tuyo para siempre.
          </p>
        </section>

        {/* En el móvil, si hay premios por recoger, van antes que la semana */}
        <div className={`max-sm:min-w-0 ${p.ready > 0 && !admin ? "max-sm:order-1" : "max-sm:order-4"}`}>
          <PassportLevels levels={p.levels} current={p.level} ready={p.ready} admin={admin} />
        </div>
      </div>
    </div>
  );
}
