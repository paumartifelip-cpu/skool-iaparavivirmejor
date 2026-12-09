import Link from "next/link";
import NextGoal from "@/components/game/NextGoal";
import Quests from "@/components/rewards/Quests";
import Coin from "@/components/rewards/coins/Coin";
import ChestCountdown from "@/components/rewards/coins/ChestCountdown";
import FreeChest from "@/components/rewards/coins/FreeChest";
import RescueButton from "@/components/rewards/coins/RescueButton";
import AchievementsGrid from "@/components/rewards/AchievementsGrid";
import { ACHIEVEMENTS, earnedAchievements, statsOf, streakOf } from "@/lib/rewards/achievements";
import { schoolDay } from "@/lib/core/today";
import { requireUser } from "@/lib/auth/auth";
import { balanceOf, CHEST_PRIZES, chestHours, chestReadyAt, RESCUE_PRICE, rescueOffer, serverTime } from "@/lib/rewards/coins";
import { dailyState } from "@/lib/rewards/quests";
import { GOALS, pathOf } from "@/lib/game/game-path";
import { rankView } from "@/lib/game/game-rank";
import { goalsOf } from "@/lib/game/objectives";

export const metadata = { title: "Objetivos" };

/** Colores claros, como el Pasaporte (el tema oscuro del juego los cambiaría por blancos). */
const LIGHT = {
  background: "#f8fafd",
  color: "#1f1f1f",
  "--color-page": "#f0f4f9",
  "--color-ink": "#1f1f1f",
  "--color-ink-2": "#444746",
  "--color-mute": "#747775",
  "--color-line": "#dde3ea",
} as React.CSSProperties;
const CARD = { background: "#fff" } as const;

/** Cabecera de cada bloque: título grande y una frase que dice para qué sirve. */
function Head({ title, text, right }: { title: string; text: string; right?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 className="text-[30px] font-black tracking-[-0.03em]">{title}</h2>
        <p className="mt-1 text-[15px] text-[#444746]">{text}</p>
      </div>
      {right}
    </div>
  );
}

/** Casilla de la franja «Hoy» (dentro de la portada): el dato y, al pulsar, baja a su bloque. */
function Stat({ href, emoji, big, label, hot }: { href: string; emoji: React.ReactNode; big: React.ReactNode; label: string; hot?: boolean }) {
  return (
    <a href={href} className="ps-sel flex flex-col gap-2 px-5 py-4 transition hover:brightness-[.98]" style={hot ? { background: "#fff1c7" } : CARD}>
      <span className="flex items-center gap-2 text-[13px] font-semibold text-[#444746]">
        <span className="text-[18px] leading-none">{emoji}</span>
        {label}
      </span>
      <b className="text-[26px] font-black leading-none tracking-[-0.03em] tabular-nums text-[#1f1f1f]">{big}</b>
    </a>
  );
}

/**
 * Objetivos: todo lo que hay que hacer en el juego, en orden y de un vistazo (en claro, como el Pasaporte).
 * Portada con lo que toca ahora y la franja «Hoy» → dos columnas (Primeros pasos y misiones | cofre y racha) → Logros.
 */
export default async function ObjetivosPage() {
  const user = await requireUser();
  const admin = user.role === "admin";
  const [goals, rank, streak, path, chest, rescue, coins, daily, stats, earnedRows] = await Promise.all([
    goalsOf(user.id),
    rankView(user.id),
    streakOf(user.id),
    pathOf(user),
    chestReadyAt(user.id),
    rescueOffer(user.id),
    balanceOf(user.id),
    dailyState(user.id),
    statsOf(user.id),
    earnedAchievements(user.id),
  ]);
  const earned = new Map(earnedRows.map((e) => [e.code, e.earned_at]));
  // Últimas 5 semanas de racha, de lunes a domingo: la última fila es la semana de hoy.
  const active = new Set(streak.days);
  const today = new Date(schoolDay() + "T00:00:00Z");
  const monday = today.getTime() - ((today.getUTCDay() + 6) % 7) * 864e5;
  const cells = Array.from({ length: 35 }, (_, i) => new Date(monday - 28 * 864e5 + i * 864e5).toISOString().slice(0, 10));
  const todayKey = today.toISOString().slice(0, 10);
  const current = admin ? undefined : goals.find((g) => g.state === "reclamar" || g.state === "ahora");
  const doneCount = goals.filter((g) => g.state === "hecho").length;
  const open = new Map(path.map((s) => [s.id as string, s]));
  // El cofre y el rescate se abren con la tienda (Primeros pasos), igual que antes.
  const shop = open.get("tienda");
  const shopOpen = admin || !shop || shop.state === "open";
  const chestReady = shopOpen && !chest;
  const canRescue = shopOpen && !!rescue;
  const missionsDone = daily.quests.filter((q) => q.done >= q.goal).length;
  // Lo primero que conviene hacer ahora, en una frase.
  const now = current?.state === "reclamar"
    ? "Tienes un premio de los Primeros pasos listo para reclamar."
    : chestReady
      ? "Tu cofre gratis está listo: ábrelo y gana monedas."
      : canRescue
        ? "Ayer no entraste: rescata tu racha antes de que se pierda."
        : current
          ? `Siguiente paso: ${current.goal}.`
          : !daily.complete
            ? "Haz las misiones de hoy para abrir el cofre sorpresa."
            : "¡Lo de hoy está hecho! Juega una partida o haz una lección más.";

  // Adónde lleva el botón de la portada: al bloque de lo que toca ahora.
  const nowHref = current?.state === "reclamar" ? "#pasos" : chestReady ? "#cofre" : canRescue ? "#racha" : current ? "#pasos" : !daily.complete ? "#misiones" : "/juego";
  const strip = [
    current && { href: "#pasos", emoji: "👣", big: `${doneCount}/${goals.length}`, label: current.state === "reclamar" ? "Pasos · ¡premio!" : "Primeros pasos", hot: current.state === "reclamar" },
    { href: "#cofre", emoji: "🎁", big: !shopOpen ? "🔒" : chest ? <ChestCountdown readyAt={chest} serverNow={serverTime()} /> : "¡Listo!", label: shopOpen && chest ? "Falta para el cofre" : "Cofre gratis", hot: chestReady },
    { href: "#racha", emoji: "🔥", big: `${streak.current} ${streak.current === 1 ? "día" : "días"}`, label: canRescue ? "Racha · ¡rescátala!" : "Racha", hot: canRescue },
    { href: "#misiones", emoji: "🎯", big: `${missionsDone}/${daily.quests.length}`, label: "Misiones de hoy" },
    { href: "#logros", emoji: "🏅", big: `${earned.size}/${ACHIEVEMENTS.length}`, label: "Logros" },
  ].filter(Boolean) as { href: string; emoji: string; big: React.ReactNode; label: string; hot?: boolean }[];

  return (
    // En claro (como el Pasaporte) aunque el resto del Juego siga oscuro. Los fondos van en «style» y la zona
    // .game-light-zone (globals.css) devuelve sus colores claros al cofre y a las misiones.
    // Mismo estilo que el Pasaporte pero otra estructura: portada a lo ancho con la franja «Hoy» dentro,
    // y debajo dos columnas (pasos y misiones a la izquierda; cofre y racha fijos a la derecha).
    <div className="game-light-zone relative left-1/2 -mb-8 w-screen -translate-x-1/2 text-[#1f1f1f] md:-mb-10" style={LIGHT}>
      <div className="mx-auto max-w-[1120px] space-y-12 px-5 pb-16 pt-10">
        {/* Portada: qué toca ahora, con un botón que lleva allí, y debajo la franja «Hoy» con todo de un vistazo */}
        <section className="overflow-hidden rounded-[32px] ring-1 ring-black/10" style={CARD}>
          <div className="flex flex-wrap items-end justify-between gap-6 p-7 sm:p-9" style={{ background: "linear-gradient(135deg,#e8f0fe 0%,#fff 70%)" }}>
            <div className="min-w-[260px] max-w-[640px] flex-1">
              <p className="text-[13px] font-black uppercase tracking-[.16em] text-[#0b57d0]">Objetivos de {user.name.split(" ")[0]}</p>
              <h1 className="mt-1 text-[40px] font-black leading-[1.02] tracking-[-0.04em] sm:text-[56px]">¿Qué hago ahora?</h1>
              <p className="mt-3 text-[18px] text-[#444746]">{now}</p>
              <a href={nowHref} className="ps-sel mt-6 inline-flex items-center gap-2 rounded-full bg-[#0b57d0] px-6 py-3 text-[16px] font-bold text-white">
                {nowHref === "/juego" ? "Ir a jugar" : "Vamos allá"} →
              </a>
            </div>
            <Link href="/juego/pasaporte" className="ps-sel flex items-center gap-3 rounded-full py-2 pl-2 pr-5 ring-1 ring-black/10" style={CARD}>
              <span className="grid h-10 w-10 place-items-center rounded-full text-[22px]" style={{ background: "#e8f0fe" }}>🛂</span>
              <span>
                <span className="block text-[11px] font-black uppercase tracking-[.12em] text-[#0b57d0]">Tu pasaporte</span>
                <span className="block text-[15px] font-bold">{rank.label}</span>
              </span>
            </Link>
          </div>
          <nav aria-label="Hoy" className={`grid grid-cols-2 gap-px border-t border-black/10 ${strip.length === 5 ? "sm:grid-cols-3 lg:grid-cols-5" : "lg:grid-cols-4"}`} style={{ background: "#dde3ea" }}>
            {strip.map((t) => (
              <Stat key={t.href} {...t} />
            ))}
          </nav>
        </section>

        <div className="grid items-start gap-10 lg:grid-cols-[1fr_380px]">
          {/* Columna principal: el camino de Primeros pasos y las misiones de hoy */}
          <div className="min-w-0 space-y-12">
            {current && (
              <section id="pasos" className="scroll-mt-40 space-y-5">
                <Head
                  title="Primeros pasos"
                  text="Cada paso te enseña una cosa del juego, te da un premio y abre la siguiente."
                  right={<p className="text-[15px] font-semibold tabular-nums text-[#444746]">{doneCount} de {goals.length} hechos</p>}
                />
                <NextGoal goal={current} total={GOALS.length} />
                {/* El camino entero, como una línea de tiempo dentro de una sola tarjeta */}
                <ol className="relative rounded-[22px] px-5 py-3 ring-1 ring-black/10" style={CARD}>
                  <span aria-hidden className="absolute bottom-8 left-[41px] top-8 w-0.5" style={{ background: "#dde3ea" }} />
                  {goals.map((g) => {
                    const done = g.state === "hecho";
                    const isNow = g === current;
                    return (
                      <li key={g.id} className="relative flex items-center gap-4 py-2.5">
                        <span
                          className={`relative grid h-11 w-11 shrink-0 place-items-center rounded-full text-[18px] font-black ${done ? "text-[#137333]" : isNow ? "text-white" : "grayscale"}`}
                          style={{ background: done ? "#e6f4ea" : isNow ? "#0b57d0" : "#f0f4f9" }}
                        >
                          {done ? "✓" : isNow ? g.n : g.emoji}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className={`block text-[16px] font-bold ${done ? "text-[#747775] line-through decoration-black/20" : isNow ? "text-[#0b57d0]" : ""}`}>
                            {g.n}. {g.goal}
                          </span>
                          <span className="block truncate text-[13px] text-[#747775]">
                            {done
                              ? g.opensName
                                ? `Abierto: ${g.opensEmoji} ${g.opensName}`
                                : "Hecho"
                              : `Premio: ${g.rewardText}${g.opensName ? ` · abre ${g.opensEmoji} ${g.opensName}` : ""}`}
                          </span>
                        </span>
                        {isNow && <span className="rounded-full px-3 py-1 text-[12px] font-bold text-[#0b57d0]" style={{ background: "#e8f0fe" }}>Ahora</span>}
                        {g.state === "luego" && <span className="text-[16px] opacity-50">🔒</span>}
                      </li>
                    );
                  })}
                </ol>
              </section>
            )}

            {!admin && !current && (
              <p id="pasos" className="scroll-mt-40 rounded-[20px] p-5 text-[17px] font-bold text-[#137333]" style={{ background: "#e6f4ea" }}>
                🎉 ¡Has hecho todos los Primeros pasos! Ya tienes el juego entero abierto.
              </p>
            )}

            <section id="misiones" className="scroll-mt-40 space-y-5">
              <Head title="Misiones de hoy" text="Termínalas todas y se abre el cofre sorpresa del día." />
              <Quests />
            </section>
          </div>

          {/* Columna lateral: cofre gratis y racha con su rescate */}
          <aside id="cada-dia" className="space-y-5">
            <h2 className="text-[13px] font-black uppercase tracking-[.16em] text-[#0b57d0]">Cada día</h2>
            <div id="cofre" className="scroll-mt-40 [&_section>div]:!flex-col [&_section>div>div]:!text-center [&_ul]:!justify-center">
              {shopOpen ? (
                <FreeChest serverNow={serverTime()} readyAt={chest} prizes={CHEST_PRIZES} hours={chestHours()} />
              ) : (
                <div className="flex items-center gap-4 rounded-[22px] p-6 ring-1 ring-black/10" style={CARD}>
                  <span className="text-[44px] opacity-50 grayscale">🎁</span>
                  <div>
                    <h3 className="text-[20px] font-black">Cofre gratis</h3>
                    <p className="mt-1 text-[15px] text-[#444746]">
                      🔒 Se abre con el paso {shop!.goalIndex + 1} de los Primeros pasos. Después tendrás uno gratis cada {chestHours()} horas.
                    </p>
                  </div>
                </div>
              )}
            </div>

            <div id="racha" className="scroll-mt-40 space-y-5 rounded-[22px] p-6 ring-1 ring-black/10" style={CARD}>
              <div className="flex items-center gap-4">
                <span className={`text-[44px] leading-none ${streak.current ? "" : "grayscale"}`}>🔥</span>
                <div>
                  <h3 className="text-[24px] font-black tracking-[-0.02em]">
                    {streak.current} {streak.current === 1 ? "día" : "días"} de racha
                  </h3>
                  <p className="text-[14px] text-[#444746]">Tu mejor racha: {streak.best}</p>
                </div>
              </div>
              {/* Últimas 5 semanas: los días con racha en naranja */}
              <div className="grid w-full grid-cols-7 gap-1.5">
                {["L", "M", "X", "J", "V", "S", "D"].map((w) => (
                  <span key={w} className="text-center text-[11px] font-semibold text-[#747775]">{w}</span>
                ))}
                {cells.map((d) => {
                  const on = active.has(d);
                  return (
                    <span
                      key={d}
                      title={`${Number(d.slice(8))}/${Number(d.slice(5, 7))}${on ? " · día de racha 🔥" : ""}`}
                      className={`grid aspect-square place-items-center rounded-lg text-[12px] tabular-nums ${on ? "font-bold" : ""} ${d > todayKey ? "opacity-30" : ""}`}
                      style={{
                        ...(on ? { background: "linear-gradient(135deg,#ffb020,#ff5a00)", color: "#fff" } : { background: "#f0f4f9", color: "#747775" }),
                        ...(d === todayKey ? { outline: "2px solid #0b57d0", outlineOffset: 2 } : {}),
                      }}
                    >
                      {Number(d.slice(8))}
                    </span>
                  );
                })}
              </div>
              <p className="text-[13px] text-[#747775]">Haz una lección o juega una partida cada día para no perderla.</p>
              <div className="rounded-[18px] p-4" style={{ background: canRescue ? "#fef7e0" : "#f0f4f9" }}>
                <p className="text-[16px] font-bold">🛟 Rescate de racha</p>
                {canRescue ? (
                  <div className="mt-3">
                    <RescueButton price={RESCUE_PRICE} canAfford={coins >= RESCUE_PRICE} streak={rescue!.streak} />
                  </div>
                ) : (
                  <p className="mt-1 flex flex-wrap items-center gap-1 text-[14px] text-[#444746]">
                    ¿Un día sin entrar? Aparece aquí y la recuperas por {RESCUE_PRICE} <Coin size={13} />.
                  </p>
                )}
              </div>
            </div>
          </aside>
        </div>

        {/* Logros: las medallas por aprender, coleccionar, constancia y comunidad */}
        <section id="logros" className="scroll-mt-40 space-y-5">
          <Head
            title="Logros"
            text="Medallas por aprender, coleccionar, mantener la racha y ayudar en la comunidad. Algunas son secretas."
            right={<p className="text-[15px] font-semibold tabular-nums text-[#444746]">{earned.size} de {ACHIEVEMENTS.length} conseguidas</p>}
          />
          <AchievementsGrid stats={stats} earned={earned} />
        </section>
      </div>
    </div>
  );
}
