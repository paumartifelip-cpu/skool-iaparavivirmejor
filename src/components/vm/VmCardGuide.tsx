import Link from "next/link";
import { CHAR_PRICE, GAME_CHARACTERS, KIND_COLOR, KIND_NAME, PACK_TIER_ODDS, PITY, REPEAT_COINS, TIERS, TIER_ORDER, type AbilityKind } from "@/lib/game/vm-rules";

/** Cuánto ayuda cada forma (5.2: cuanto más raro, mejor habilidad). */
const HELP: Record<(typeof TIER_ORDER)[number], string> = {
  comun: "Ayuda un poco",
  plata: "Ayuda bastante",
  oro: "La mejor: ayuda mucho",
};

/** Qué hace cada tipo de habilidad, en una frase. */
const KIND_TEXT: Record<AbilityKind, string> = {
  partida: "Mientras respondes: más segundos, quitar respuestas malas…",
  atacar: "Tus victorias cuentan más o atacas más veces.",
  defender: "Vuestros países aguantan más.",
  premios: "Más monedas y mejores sobres.",
  pique: "Robas monedas o te burlas del otro equipo.",
};

/** Así es un personaje: su imagen con el fondo de su forma (aquí, Oro). */
function GameCardSample() {
  return (
    <div aria-hidden className="relative mt-1 h-[112px] w-[84px] shrink-0 overflow-hidden rounded-[14px] ring-2 ring-[#ffd60a]" style={{ background: "radial-gradient(circle at 50% 38%, #fff1a8, #d99a0e 80%)" }}>
      <span className="absolute inset-0 grid place-items-center text-[38px]">🏆</span>
      <span className="absolute inset-x-0 bottom-0 bg-black/45 py-1 text-center text-[10px] font-bold text-[#ffe680]">🥇 Oro</span>
    </div>
  );
}

/** Así es un cromo: pegatina con marco blanco y la franja del curso. */
function StickerSample() {
  return (
    <div aria-hidden className="mt-1 h-[112px] w-[84px] shrink-0 -rotate-3 rounded-[14px] bg-white p-[5px] shadow-[0_6px_18px_rgba(0,0,0,.35)]">
      <div className="relative h-full w-full overflow-hidden rounded-[10px] bg-[linear-gradient(160deg,#5eb0ff,#7b6cff)]">
        <span className="absolute inset-0 grid place-items-center pb-4 text-[30px]">📗</span>
        <span className="absolute inset-x-0 bottom-0 bg-black/55 px-1.5 py-1 text-[9px] font-bold leading-tight text-white">Curso de IA</span>
      </div>
    </div>
  );
}

/** «¿Qué cartas hay?»: personajes (juego) y cromos (álbum), las 3 formas y los tipos de habilidad, explicado en la tienda. */
export default function VmCardGuide() {
  return (
    <section id="cartas" className="scroll-mt-40 space-y-4">
      <div>
        <h2 className="text-[22px] font-semibold tracking-[-0.02em]">¿Qué cartas hay?</h2>
        <p className="mt-1 text-[15px] text-white/60">Hay dos clases de cartas: los <b className="text-white">personajes</b> (para el juego) y los <b className="text-white">cromos</b> (para el álbum). Aquí solo se venden personajes.</p>
      </div>

      {/* Las dos clases: se distinguen a simple vista (pegatina blanca / carta oscura con su forma) */}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="flex gap-5 rounded-[24px] bg-white/[.06] p-6 ring-1 ring-white/15">
          <GameCardSample />
          <div className="min-w-0">
            <span className="w-fit rounded-md bg-[#0a72ef] px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider">Los de esta tienda</span>
            <h3 className="mt-3 text-[22px] font-semibold leading-tight">🃏 Personajes</h3>
            <p className="mt-1 text-[13px] text-white/50">Fondo blanco, plateado o dorado según su forma</p>
            <ul className="mt-3 space-y-1.5 text-[15px] text-white/75">
              <li>• Cada uno tiene <b className="text-white">una habilidad</b> que te ayuda en el mapa.</li>
              <li>• Salen en <b className="text-white">sobres</b> o se compran aquí con monedas.</li>
              <li>• <b className="text-white">Cuentan todos</b> los que tengas.</li>
            </ul>
            <Link href="/juego/personajes" className="mt-4 inline-block text-[14px] font-semibold text-[#5aa2ff] hover:underline">
              Mis personajes ›
            </Link>
          </div>
        </div>
        <div className="flex gap-5 rounded-[24px] bg-white/[.03] p-6 ring-1 ring-white/10">
          <StickerSample />
          <div className="min-w-0">
            <span className="w-fit rounded-md bg-white/15 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider">No se venden</span>
            <h3 className="mt-3 text-[22px] font-semibold leading-tight">📗 Cromos</h3>
            <p className="mt-1 text-[13px] text-white/50">Pegatina con marco blanco</p>
            <ul className="mt-3 space-y-1.5 text-[15px] text-white/75">
              <li>• Hay <b className="text-white">uno por curso</b>: se consigue <b className="text-white">acabando el curso</b>.</li>
              <li>• Van en tu <b className="text-white">álbum</b> y te dan <b className="text-white">monedas cada día</b>.</li>
              <li>• No tienen habilidad ni sirven en el mapa.</li>
            </ul>
            <Link href="/album" className="mt-4 inline-block text-[14px] font-semibold text-[#5aa2ff] hover:underline">
              Mi álbum ›
            </Link>
          </div>
        </div>
      </div>

      {/* Las 3 formas */}
      <div className="rounded-[24px] bg-white/[.03] p-5 ring-1 ring-white/10 sm:p-6">
        <h3 className="text-[18px] font-semibold">Las 3 formas de los personajes</h3>
        <p className="mt-1 text-[14px] text-white/55">Cada personaje es de una forma para siempre: no sube ni baja. Oro es la mejor.</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {TIER_ORDER.map((t) => {
            const tier = TIERS[t];
            const n = GAME_CHARACTERS.filter((c) => c.tier === t).length;
            return (
              // Fondo de su forma (blanco, plata u oro), como el de sus imágenes; texto oscuro encima
              <div key={t} className="overflow-hidden rounded-[18px]" style={{ background: `linear-gradient(160deg, ${tier.bg[0]}, ${tier.bg[1]})`, color: "#1d1d1f" }}>
                <div className="p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[20px] font-bold">
                      {tier.emoji} {tier.name}
                    </span>
                    <span className="text-[13px] opacity-60">{n} personajes</span>
                  </div>
                  <p className="mt-1 text-[14px] font-medium opacity-80">Fondo {t === "comun" ? "blanco" : t === "plata" ? "plateado" : "dorado"} · {HELP[t]}</p>
                </div>
                <dl className="space-y-1 px-4 py-3 text-[13px]" style={{ background: "rgba(255,255,255,.45)", borderTop: "1px solid rgba(0,0,0,.08)" }}>
                  <div className="flex justify-between gap-2">
                    <dt className="opacity-60">Sale en un sobre</dt>
                    <dd className="font-semibold tabular-nums">{PACK_TIER_ODDS[t]} %</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="opacity-60">En la tienda</dt>
                    <dd className="font-semibold tabular-nums">{`${CHAR_PRICE[t].toLocaleString("es-ES")} monedas`}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="opacity-60">Si te sale repetido</dt>
                    <dd className="font-semibold tabular-nums">+{REPEAT_COINS[t]} monedas</dd>
                  </div>
                </dl>
              </div>
            );
          })}
        </div>
        <p className="mt-3 text-[13px] text-white/50">
          Si abres {PITY} sobres seguidos sin Oro, el siguiente lo trae seguro. El sobre dorado trae siempre un Oro.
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
