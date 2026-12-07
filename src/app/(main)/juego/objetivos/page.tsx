import Link from "next/link";
import NextGoal from "@/components/game/NextGoal";
import Quests from "@/components/rewards/Quests";
import { streakOf } from "@/lib/rewards/achievements";
import { requireUser } from "@/lib/auth/auth";
import { chestReadyAt } from "@/lib/rewards/coins";
import { GOALS, pathOf, type StepId } from "@/lib/game/game-path";
import { rankView } from "@/lib/game/game-rank";
import { goalsOf } from "@/lib/game/objectives";

export const metadata = { title: "Objetivos" };

/** Más cosas que hacer, cada una con su pantalla (se abren con los Primeros pasos). */
const MORE: { id: StepId | "logros"; emoji: string; name: string; text: string; href: string }[] = [
  { id: "puzles", emoji: "🧩", name: "Puzles", text: "Entrega copias repetidas y llévate premios", href: "/juego/retos" },
  { id: "divisiones", emoji: "🏆", name: "La Liga", text: "Compite cada semana y sube de división", href: "/juego/division" },
  { id: "logros", emoji: "🏅", name: "Logros", text: "Medallas por aprender, coleccionar y ayudar", href: "/logros" },
];

/** Objetivos: los Primeros pasos (el paso a paso), lo de hoy y la semana, y el resto de retos del juego. */
export default async function ObjetivosPage() {
  const user = await requireUser();
  const admin = user.role === "admin";
  const goals = await goalsOf(user.id);
  const current = goals.find((g) => g.state === "reclamar" || g.state === "ahora");
  const doneCount = goals.filter((g) => g.state === "hecho").length;
  const rank = await rankView(user.id);
  const streak = await streakOf(user.id);
  const open = new Map((await pathOf(user)).map((s) => [s.id as string, s]));
  const chest = await chestReadyAt(user.id);

  return (
    <div className="space-y-12">
      <header className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <p className="text-[13px] font-semibold uppercase tracking-[.22em] text-[#5eb0ff]">Objetivos</p>
          <h1 className="mt-1 text-[40px] font-bold leading-[1.04] tracking-[-0.035em] sm:text-[50px]">¿Qué hago ahora?</h1>
        </div>
        <div className="flex items-center gap-4 rounded-[22px] bg-white/[.06] px-5 py-4 ring-1 ring-white/10">
          <span className="text-[34px]">{rank.emoji}</span>
          <div>
            <p className="text-[17px] font-semibold">Rango {rank.label}</p>
            <div className="mt-1.5 h-1.5 w-40 overflow-hidden rounded-full bg-white/10">
              <span className="block h-full rounded-full" style={{ width: `${((rank.xp - rank.from) / (rank.to - rank.from)) * 100}%`, background: rank.color }} />
            </div>
            <p className="mt-1 text-[13px] text-white/55">Cuanto más rango, más monedas · faltan {rank.left} puntos</p>
          </div>
        </div>
      </header>

      {/* Primeros pasos: el paso a paso para aprender a jugar */}
      {!admin && (
        <section>
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2 className="text-[26px] font-bold tracking-[-0.02em]">Primeros pasos</h2>
              <p className="mt-1 text-[15px] text-white/60">Cada paso te enseña una cosa del juego, te da un premio y abre la siguiente.</p>
            </div>
            <p className="text-[15px] tabular-nums text-white/60">
              {doneCount} de {goals.length}
            </p>
          </div>
          <div className="mt-5 space-y-3">
            {current && <NextGoal goal={current} total={GOALS.length} />}
            <ol className="grid gap-2 sm:grid-cols-2">
              {goals
                .filter((g) => g !== current)
                .map((g) => (
                  <li
                    key={g.id}
                    className={`flex items-center gap-4 rounded-[20px] px-4 py-3 ring-1 ${g.state === "hecho" ? "bg-white/[.03] ring-white/5" : "bg-white/[.05] ring-white/10"}`}
                  >
                    <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-full text-[22px] ${g.state === "hecho" ? "bg-[#30d158]/20" : "bg-white/10 grayscale"}`}>
                      {g.state === "hecho" ? "✓" : g.emoji}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={`block text-[16px] font-semibold ${g.state === "hecho" ? "text-white/50 line-through decoration-white/30" : ""}`}>
                        {g.n}. {g.goal}
                      </span>
                      <span className="block truncate text-[13px] text-white/50">
                        {g.state === "hecho"
                          ? g.opensName
                            ? `Abierto: ${g.opensEmoji} ${g.opensName}`
                            : "Hecho"
                          : `Premio: ${g.rewardText}${g.opensName ? ` · abre ${g.opensEmoji} ${g.opensName}` : ""}`}
                      </span>
                    </span>
                    {g.state === "luego" && <span className="text-[16px] opacity-50">🔒</span>}
                  </li>
                ))}
            </ol>
            {!current && <p className="rounded-[20px] bg-[#30d158]/15 p-5 text-[17px] font-semibold ring-1 ring-[#30d158]/40">🎉 ¡Has hecho todos los Primeros pasos! Ya tienes el juego entero abierto.</p>}
          </div>
        </section>
      )}

      {/* Lo de hoy y la semana */}
      <section>
        <h2 className="text-[26px] font-bold tracking-[-0.02em]">Hoy</h2>
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <div className="flex items-center gap-4 rounded-[22px] bg-white/[.05] p-5 ring-1 ring-white/10">
            <span className={`text-[44px] ${streak.current ? "" : "grayscale"}`}>🔥</span>
            <div>
              <p className="text-[22px] font-bold">
                {streak.current} {streak.current === 1 ? "día" : "días"} de racha
              </p>
              <p className="text-[14px] text-white/55">Haz una lección o juega una partida cada día · mejor: {streak.best}</p>
            </div>
          </div>
          <Link href="/juego/tienda#gratis" className="ps-sel flex items-center gap-4 rounded-[22px] bg-white/[.05] p-5 ring-1 ring-white/10">
            <span className="text-[44px]">🎁</span>
            <div>
              <p className="text-[22px] font-bold">{chest ? "Cofre gratis cargando" : "¡Cofre gratis listo!"}</p>
              <p className="text-[14px] text-white/55">Uno cada pocas horas, en la tienda →</p>
            </div>
          </Link>
        </div>
        <div className="mt-4">
          <Quests />
        </div>
      </section>

      {/* El resto de retos del juego */}
      <section>
        <h2 className="text-[26px] font-bold tracking-[-0.02em]">Más retos</h2>
        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          {MORE.map((m) => {
            const st = m.id === "logros" ? null : open.get(m.id);
            const locked = !!st && st.state !== "open";
            return (
              <Link
                key={m.id}
                href={m.href}
                className={`ps-sel flex flex-col gap-2 rounded-[22px] p-5 ring-1 ring-white/10 ${locked ? "bg-white/[.03]" : "bg-white/[.06]"}`}
              >
                <span className={`text-[36px] ${locked ? "opacity-50 grayscale" : ""}`}>{m.emoji}</span>
                <b className="text-[18px]">{m.name}</b>
                <span className="text-[14px] text-white/55">{locked && st?.goal ? `🔒 Se abre con el paso ${st.goalIndex + 1}` : m.text}</span>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
