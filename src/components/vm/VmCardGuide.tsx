import Link from "next/link";
import { CHAR_PRICE, GAME_CHARACTERS, KIND_COLOR, KIND_NAME, PACK_TIER_ODDS, PITY, REPEAT_COINS, TIERS, TIER_ORDER, type AbilityKind } from "@/lib/game/vm-rules";

/** Cuánto ayuda cada forma (5.2: cuanto más raro, mejor habilidad). */
const HELP: Record<(typeof TIER_ORDER)[number], string> = {
  comun: "Ayuda un poco",
  plata: "Ayuda bastante",
  oro: "Ayuda mucho",
  icono: "Ayuda muchísimo",
};

/** Qué hace cada tipo de habilidad, en una frase. */
const KIND_TEXT: Record<AbilityKind, string> = {
  partida: "Mientras respondes: más segundos, quitar respuestas malas…",
  atacar: "Tus victorias cuentan más o atacas más veces.",
  defender: "Vuestros países aguantan más.",
  premios: "Más monedas y mejores sobres.",
  pique: "Robas monedas o te burlas del otro equipo.",
};

/** «¿Qué cartas hay?»: las dos clases de personajes, las 4 formas y los tipos de habilidad, explicado en la tienda. */
export default function VmCardGuide() {
  return (
    <section id="cartas" className="scroll-mt-40 space-y-4">
      <div>
        <h2 className="text-[22px] font-semibold tracking-[-0.02em]">¿Qué cartas hay?</h2>
        <p className="mt-1 text-[15px] text-white/60">En la escuela hay dos clases de personajes. En esta tienda solo se venden los del juego.</p>
      </div>

      {/* Las dos clases */}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-[24px] bg-white/[.06] p-6 ring-1 ring-white/15">
          <span className="w-fit rounded-md bg-[#0a72ef] px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider">Los de esta tienda</span>
          <h3 className="mt-3 text-[22px] font-semibold leading-tight">🃏 Personajes del juego</h3>
          <ul className="mt-3 space-y-1.5 text-[15px] text-white/75">
            <li>• Cada uno tiene <b className="text-white">una habilidad</b> que te ayuda en el mapa.</li>
            <li>• Salen en <b className="text-white">sobres</b> o se compran aquí con monedas.</li>
            <li>• <b className="text-white">Cuentan todos</b> los que tengas: no hay que elegir ni ponerse nada.</li>
          </ul>
          <Link href="/juego/personajes" className="mt-4 inline-block text-[14px] font-semibold text-[#5aa2ff] hover:underline">
            Ver los míos ›
          </Link>
        </div>
        <div className="rounded-[24px] bg-white/[.03] p-6 ring-1 ring-white/10">
          <span className="w-fit rounded-md bg-white/15 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider">No se venden</span>
          <h3 className="mt-3 text-[22px] font-semibold leading-tight">📗 Personajes del álbum</h3>
          <ul className="mt-3 space-y-1.5 text-[15px] text-white/75">
            <li>• Hay <b className="text-white">uno por curso</b> y se consigue <b className="text-white">acabando el curso</b>.</li>
            <li>• Te dan <b className="text-white">monedas cada día</b>: más cuanto más largo es el curso.</li>
            <li>• Si apruebas todos los tests del curso, sale dorado y da el doble.</li>
          </ul>
          <Link href="/album" className="mt-4 inline-block text-[14px] font-semibold text-[#5aa2ff] hover:underline">
            Ir al álbum ›
          </Link>
        </div>
      </div>

      {/* Las 4 formas */}
      <div className="rounded-[24px] bg-white/[.03] p-5 ring-1 ring-white/10 sm:p-6">
        <h3 className="text-[18px] font-semibold">Las 4 formas de los personajes del juego</h3>
        <p className="mt-1 text-[14px] text-white/55">Cada personaje es de una forma para siempre: no sube ni baja. Cuanto más raro, mejor es su habilidad.</p>
        <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {TIER_ORDER.map((t) => {
            const tier = TIERS[t];
            const n = GAME_CHARACTERS.filter((c) => c.tier === t).length;
            const price = t === "icono" ? null : CHAR_PRICE[t];
            return (
              <div key={t} className="overflow-hidden rounded-[18px] ring-1 ring-white/15" style={{ background: `linear-gradient(160deg, ${tier.bg[0]}55, ${tier.bg[1]})` }}>
                <div className="p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[20px] font-bold" style={{ color: tier.color }}>
                      {tier.emoji} {tier.name}
                    </span>
                    <span className="text-[13px] text-white/50">{n} personajes</span>
                  </div>
                  <p className="mt-1 text-[14px] font-medium text-white/85">{HELP[t]}</p>
                </div>
                <dl className="space-y-1 border-t border-white/10 bg-black/20 px-4 py-3 text-[13px]">
                  <div className="flex justify-between gap-2">
                    <dt className="text-white/55">Sale en un sobre</dt>
                    <dd className="font-semibold tabular-nums">{PACK_TIER_ODDS[t]} %</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-white/55">En la tienda</dt>
                    <dd className="font-semibold tabular-nums">{price ? `${price.toLocaleString("es-ES")} monedas` : "No se vende"}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-white/55">Si te sale repetido</dt>
                    <dd className="font-semibold tabular-nums">+{REPEAT_COINS[t]} monedas</dd>
                  </div>
                </dl>
              </div>
            );
          })}
        </div>
        <p className="mt-3 text-[13px] text-white/50">
          Si abres {PITY} sobres seguidos sin Icono, el siguiente lo trae seguro. El sobre dorado trae siempre un Oro o un Icono.
        </p>
      </div>

      {/* Tipos de habilidad */}
      <div className="rounded-[24px] bg-white/[.03] p-5 ring-1 ring-white/10 sm:p-6">
        <h3 className="text-[18px] font-semibold">Qué hace cada habilidad</h3>
        <p className="mt-1 text-[14px] text-white/55">El color del nombre de la habilidad en cada carta te dice de qué tipo es.</p>
        <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
          {(Object.keys(KIND_NAME) as AbilityKind[]).map((k) => (
            <div key={k} className="rounded-[14px] bg-white/[.05] p-3.5">
              <span className="flex items-center gap-2 text-[15px] font-bold" style={{ color: KIND_COLOR[k] }}>
                <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: KIND_COLOR[k] }} />
                {KIND_NAME[k]}
              </span>
              <p className="mt-1 text-[13px] leading-snug text-white/70">{KIND_TEXT[k]}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
