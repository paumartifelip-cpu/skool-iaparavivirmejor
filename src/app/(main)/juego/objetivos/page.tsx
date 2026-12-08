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

/** Ficha del resumen: el dato en grande y, al pulsar, baja a su bloque. */
function Tile({ href, emoji, big, label, hot }: { href: string; emoji: React.ReactNode; big: React.ReactNode; label: string; hot?: boolean }) {
  return (
    <a href={href} className="ps-sel flex items-center gap-4 rounded-[22px] px-5 py-5 ring-1 ring-black/10" style={hot ? { background: "#fff1c7" } : CARD}>
      <span className="text-[34px] leading-none">{emoji}</span>
      <span className="min-w-0">
        <b className="block text-[26px] font-black leading-none tracking-[-0.03em] tabular-nums text-[#0b57d0]">{big}</b>
        <span className="mt-1 block text-[14px] font-semibold text-[#444746]">{label}</span>
      </span>
    </a>
  );
}

/**
 * Objetivos: todo lo que hay que hacer en el juego, en orden y de un vistazo (en claro, como el Pasaporte).
 * Portada con lo que toca ahora → resumen → Primeros pasos → Cada día (cofre gratis, racha y misiones) → Logros.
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

  return (
    // En claro (como el Pasaporte) aunque el resto del Juego siga oscuro. Los fondos van en «style» y la zona
    // .game-light-zone (globals.css) devuelve sus colores claros al cofre y a las misiones.
    <div className="game-light-zone relative left-1/2 -mb-8 w-screen -translate-x-1/2 text-[#1f1f1f] md:-mb-10" style={LIGHT}>
      <div className="mx-auto max-w-[1120px] space-y-12 px-5 pb-16 pt-10">
        {/* Portada: tu racha como trofeo, qué toca ahora y tu pasaporte */}
        <section className="flex flex-wrap items-center gap-8 rounded-[32px] p-7 ring-1 ring-black/10 sm:p-9" style={CARD}>
          <div className="grid h-[150px] w-[150px] shrink-0 place-items-center rounded-[34px] bg-[#15171c] text-center text-white shadow-[0_24px_50px_-18px_rgba(0,0,0,.55)]">
            <div>
              <p className="text-[12px] font-black uppercase tracking-[.25em] text-[#ffcd2e]">Racha</p>
              <p className="text-[70px] font-black leading-none tracking-[-0.05em] tabular-nums">{streak.current}</p>
              <p className="mt-1 text-[12px] font-semibold text-white/55">{streak.current === 1 ? "día 🔥" : "días 🔥"}</p>
            </div>
          </div>
          <div className="min-w-[240px] flex-1">
            <p className="text-[13px] font-black uppercase tracking-[.16em] text-[#0b57d0]">Objetivos de {user.name.split(" ")[0]}</p>
            <h1 className="mt-1 text-[40px] font-black leading-[1.02] tracking-[-0.04em] sm:text-[52px]">¿Qué hago ahora?</h1>
            <p className="mt-3 max-w-[560px] text-[17px] text-[#444746]">{now}</p>
          </div>
          <Link href="/juego/pasaporte" className="ps-sel w-[170px] shrink-0 overflow-hidden rounded-[22px] ring-1 ring-black/10" style={CARD}>
            <div className="grid h-[104px] place-items-center text-[52px] leading-none" style={{ background: "#e8f0fe" }}>
              🛂
            </div>
            <div className="px-3 py-3 text-center">
              <p className="text-[11px] font-black uppercase tracking-[.12em] text-[#0b57d0]">Tu pasaporte</p>
              <p className="mt-1 text-[14px] font-bold leading-snug">{rank.label}</p>
              <div className="mx-auto mt-2 h-1.5 w-full overflow-hidden rounded-full" style={{ background: "#e1e3e1" }}>
                <span className="block h-full rounded-full bg-[#0b57d0]" style={{ width: `${Math.max(rank.pct, 3)}%` }} />
              </div>
            </div>
          </Link>
        </section>

        {/* Resumen: todo de un vistazo; cada ficha baja a su bloque */}
        <nav aria-label="Resumen" className={`grid grid-cols-2 gap-4 ${current ? "sm:grid-cols-3 lg:grid-cols-5" : "lg:grid-cols-4"}`}>
          {current && (
            <Tile href="#pasos" emoji="👣" big={`${doneCount}/${goals.length}`} label={current.state === "reclamar" ? "Primeros pasos · ¡premio!" : "Primeros pasos"} hot={current.state === "reclamar"} />
          )}
          <Tile href="#cofre" emoji="🎁" big={!shopOpen ? "🔒" : chest ? <ChestCountdown readyAt={chest} serverNow={serverTime()} /> : "¡Listo!"} label={shopOpen && chest ? "Falta para el cofre" : "Cofre gratis"} hot={chestReady} />
          <Tile href="#racha" emoji="🔥" big={`${streak.current} ${streak.current === 1 ? "día" : "días"}`} label={canRescue ? "Racha · ¡rescátala!" : "Racha"} hot={canRescue} />
          <Tile href="#misiones" emoji="🎯" big={`${missionsDone}/${daily.quests.length}`} label="Misiones de hoy" />
          <Tile href="#logros" emoji="🏅" big={`${earned.size}/${ACHIEVEMENTS.length}`} label="Logros" />
        </nav>

        {/* 1. Primeros pasos: el paso a paso para aprender a jugar */}
        {current && (
          <section id="pasos" className="scroll-mt-40 space-y-5">
            <Head
              title="Primeros pasos"
              text="Cada paso te enseña una cosa del juego, te da un premio y abre la siguiente."
              right={<p className="text-[15px] font-semibold tabular-nums text-[#444746]">{doneCount} de {goals.length} hechos</p>}
            />
            <NextGoal goal={current} total={GOALS.length} />
            <ol className="grid gap-3 sm:grid-cols-2">
              {goals
                .filter((g) => g !== current)
                .map((g) => {
                  const done = g.state === "hecho";
                  return (
                    <li key={g.id} className="flex items-center gap-4 rounded-[20px] px-4 py-3 ring-1 ring-black/10" style={done ? { background: "#f8fafd" } : CARD}>
                      <span
                        className={`grid h-11 w-11 shrink-0 place-items-center rounded-full text-[20px] font-black ${done ? "text-[#137333]" : "grayscale"}`}
                        style={{ background: done ? "#e6f4ea" : "#f0f4f9" }}
                      >
                        {done ? "✓" : g.emoji}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className={`block text-[16px] font-bold ${done ? "text-[#747775] line-through decoration-black/20" : ""}`}>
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
                      {g.state === "luego" && <span className="text-[16px] opacity-50">🔒</span>}
                    </li>
                  );
                })}
            </ol>
          </section>
        )}

        {!admin && !current && (
          <p className="rounded-[20px] p-5 text-[17px] font-bold text-[#137333]" style={{ background: "#e6f4ea" }}>
            🎉 ¡Has hecho todos los Primeros pasos! Ya tienes el juego entero abierto.
          </p>
        )}

        {/* 2. Cada día: cofre gratis, racha (con su rescate) y misiones */}
        <section id="cada-dia" className="scroll-mt-40 space-y-5">
          <Head title="Cada día" text="Abre el cofre gratis, mantén tu racha y haz las misiones: así ganas monedas todos los días." />
          <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
            <div id="cofre" className="scroll-mt-40 [&>*]:h-full">
              {shopOpen ? (
                <FreeChest serverNow={serverTime()} readyAt={chest} prizes={CHEST_PRIZES} hours={chestHours()} />
              ) : (
                <div className="flex h-full items-center gap-4 rounded-[22px] p-6 ring-1 ring-black/10" style={CARD}>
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

            <div id="racha" className="flex scroll-mt-40 flex-col justify-between gap-5 rounded-[22px] p-6 ring-1 ring-black/10" style={CARD}>
              <div className="flex items-center gap-4">
                <span className={`text-[44px] leading-none ${streak.current ? "" : "grayscale"}`}>🔥</span>
                <div>
                  <h3 className="text-[24px] font-black tracking-[-0.02em]">
                    {streak.current} {streak.current === 1 ? "día" : "días"} de racha
                  </h3>
                  <p className="text-[14px] text-[#444746]">Haz una lección o juega una partida cada día · tu mejor racha: {streak.best}</p>
                </div>
              </div>
              {/* Últimas 5 semanas: los días con racha en naranja */}
              <div className="grid w-fit grid-cols-7 gap-1.5">
                {["L", "M", "X", "J", "V", "S", "D"].map((w) => (
                  <span key={w} className="w-8 text-center text-[11px] font-semibold text-[#747775]">{w}</span>
                ))}
                {cells.map((d) => {
                  const on = active.has(d);
                  return (
                    <span
                      key={d}
                      title={`${Number(d.slice(8))}/${Number(d.slice(5, 7))}${on ? " · día de racha 🔥" : ""}`}
                      className={`grid h-8 w-8 place-items-center rounded-lg text-[12px] tabular-nums ${on ? "font-bold" : ""} ${d > todayKey ? "opacity-30" : ""}`}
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
          </div>

          <div id="misiones" className="scroll-mt-40">
            <Quests />
          </div>
        </section>

        {/* 3. Logros: las medallas por aprender, coleccionar, constancia y comunidad */}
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
