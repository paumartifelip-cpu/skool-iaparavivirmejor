import GameBackdrop from "@/components/game/GameBackdrop";
import GameScreen from "@/components/game/GameScreen";
import Coin from "@/components/coins/Coin";
import Link from "next/link";
import Avatar from "@/components/Avatar";
import Quests from "@/components/Quests";
import {
  ACHIEVEMENTS,
  earnedAchievements,
  statsOf,
  streakOf,
} from "@/lib/achievements";
import { requireUser } from "@/lib/auth";
import {
  LEVEL_POINTS,
  levelFor,
  parseLevelNames,
  pointsToNext,
} from "@/lib/levels";
import { getCommunity } from "@/lib/queries";
import { formatDate } from "@/lib/site";
import { pointsOf, xpBreakdown } from "@/lib/social";
import { TIER } from "@/lib/tiers";

export default async function LogrosPage() {
  const user = await requireUser();
  const xp = pointsOf(user.id);
  const level = levelFor(xp);
  const toNext = pointsToNext(xp);
  const names = parseLevelNames(getCommunity().level_names);
  const stats = statsOf(user.id);
  const streak = streakOf(user.id);
  const earned = new Map(
    earnedAchievements(user.id).map((e) => [e.code, e.earned_at]),
  );
  const xpBy = xpBreakdown(user.id);
  const progress =
    toNext === null
      ? 100
      : ((xp - LEVEL_POINTS[level - 1]) /
          (LEVEL_POINTS[level] - LEVEL_POINTS[level - 1])) *
        100;

  // Últimas 5 semanas de actividad (lunes a domingo)
  const active = new Set(streak.days);
  const today = new Date();
  const start = new Date(
    Date.UTC(
      today.getUTCFullYear(),
      today.getUTCMonth(),
      today.getUTCDate() - 34 - ((today.getUTCDay() + 6) % 7),
    ),
  );
  const cells = Array.from(
    { length: 35 + ((today.getUTCDay() + 6) % 7) + 1 },
    (_, i) => {
      const d = new Date(start.getTime() + i * 864e5);
      return d.toISOString().slice(0, 10);
    },
  ).slice(-35);
  const todayKey = today.toISOString().slice(0, 10);

  return (
    <GameBackdrop>
      <GameScreen
        eyebrow="Tus logros"
        title="Logros"
        steps={[
          ["Aprende cada día", "Tu racha 🔥 crece y las misiones dan cofres."],
          [
            "Desbloquea logros",
            "Por aprender, coleccionar, constancia y comunidad.",
          ],
          [
            "Busca los secretos",
            "Algunos no se dicen hasta que los consigues.",
          ],
        ]}
      >
        <div className="space-y-6">
          <section className="grid gap-6 rounded-2xl border border-line bg-white p-6 md:grid-cols-3">
            <div className="flex items-center gap-4">
              <Avatar user={user} size={72} level={level} link={false} />
              <div className="min-w-0 flex-1">
                <div className="text-lg font-bold">
                  Nivel {level} · {names[level - 1]}
                </div>
                <div className="text-[14px] text-mute">
                  <Coin /> {xp} monedas ganadas en total
                </div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#ececf0]">
                  <div
                    className="h-full rounded-full bg-[#0071e3]"
                    style={{ width: `${Math.max(3, progress)}%` }}
                  />
                </div>
                <div className="mt-1 text-[12px] text-mute">
                  {toNext === null
                    ? "Nivel máximo 🏆"
                    : `Te faltan ${toNext} monedas para el nivel ${level + 1}`}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-4 md:border-x md:border-line md:px-6">
              <div
                className={`text-5xl ${streak.current ? "flame" : "grayscale"}`}
              >
                🔥
              </div>
              <div>
                <div className="text-2xl font-bold">
                  {streak.current} {streak.current === 1 ? "día" : "días"}
                </div>
                <div className="text-[14px] text-mute">
                  Racha actual · mejor: {streak.best}
                </div>
                <div className="mt-1 text-[12px] text-mute">
                  {streak.current
                    ? "¡Vuelve mañana para no perderla!"
                    : "Entra mañana otra vez para empezar una racha."}
                </div>
              </div>
            </div>
            <div>
              <div className="mb-1.5 text-[12px] font-bold uppercase tracking-wide text-mute">
                Últimas 5 semanas
              </div>
              <div className="grid w-fit grid-cols-7 gap-1">
                {cells.map((d) => (
                  <span
                    key={d}
                    title={d}
                    className={`h-4 w-4 rounded-[4px] ${active.has(d) ? "bg-[#f76707]" : "bg-[#efeff3]"} ${d === todayKey ? "ring-2 ring-ink/40" : ""}`}
                  />
                ))}
              </div>
            </div>
          </section>

          <Quests />

          <section className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
            <XpBox
              emoji="📘"
              label="Lecciones"
              sub={`${stats.lessons} × 2 monedas`}
              xp={xpBy.lesson}
            />
            <XpBox
              emoji="🎴"
              label="Cromos"
              sub={`${stats.cards} × 10 monedas`}
              xp={xpBy.card}
            />
            <XpBox
              emoji="👍"
              label="«Me gusta» recibidos"
              sub={`${stats.likesReceived} × 1 moneda`}
              xp={xpBy.like}
            />
            <XpBox
              emoji="🏅"
              label="Logros"
              sub={`${earned.size} de ${ACHIEVEMENTS.length}`}
              xp={xpBy.achievement}
            />
            <XpBox
              emoji="🧠"
              label="Tests"
              sub={`${stats.quizzesPassed} aprobados`}
              xp={xpBy.quiz}
            />
            <XpBox
              emoji="🎁"
              label="Cofres y retos"
              sub={`${stats.chests} cofres · ${stats.weeklyWins} retos`}
              xp={xpBy.reward}
            />
          </section>

          <section className="rounded-2xl border border-line bg-white p-6">
            <div className="mb-4 flex items-baseline justify-between">
              <h1 className="text-xl font-bold">Logros</h1>
              <span className="text-[14px] text-mute">
                {earned.size}/{ACHIEVEMENTS.length} conseguidos
              </span>
            </div>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
              {ACHIEVEMENTS.map((a) => {
                const at = earned.get(a.code);
                // Secretos sin descubrir: solo se ve que existen.
                if (a.secret && !at)
                  return (
                    <div
                      key={a.code}
                      title="Logro secreto: sigue explorando…"
                      className="flex flex-col items-center rounded-xl border border-dashed border-line bg-gradient-to-br from-[#f7f7fb] to-[#f1effa] p-4 text-center"
                    >
                      <div className="grid h-16 w-16 place-items-center rounded-full bg-[#e9e6f5] text-3xl text-[#8e84b8]">
                        ?
                      </div>
                      <div className="mt-3 text-[15px] font-bold leading-tight text-[#6c6396]">
                        ???
                      </div>
                      <div className="mt-0.5 text-[12px] leading-snug text-mute">
                        Logro secreto. Hay cosas escondidas por la web…
                      </div>
                      <div className="mt-2 text-[11px] text-mute">
                        +{a.xp} <Coin /> · {TIER[a.tier].label}
                      </div>
                    </div>
                  );
                const [cur, goal] = a.progress(stats);
                const t = TIER[a.tier];
                return (
                  <div
                    key={a.code}
                    className={`lift flex flex-col items-center rounded-xl border p-4 text-center ${at ? (a.secret ? "border-transparent bg-gradient-to-br from-[#f4f0ff] to-[#fff6e0] shadow-sm" : "border-transparent bg-[#fafafc] shadow-sm") : "border-line"}`}
                  >
                    <div
                      className={`grid h-16 w-16 place-items-center rounded-full text-3xl ${at ? "" : "opacity-40 grayscale"}`}
                      style={{
                        background: at ? t.bg : "#efeff3",
                        boxShadow: at ? `0 0 0 3px ${t.ring}` : undefined,
                      }}
                    >
                      {at ? a.emoji : "🔒"}
                    </div>
                    <div className="mt-3 text-[15px] font-bold leading-tight">
                      {a.name}
                    </div>
                    {a.secret && (
                      <div className="mt-0.5 text-[10px] font-bold uppercase tracking-widest text-[#7c5cff]">
                        🤫 Secreto
                      </div>
                    )}
                    <div className="mt-0.5 text-[12px] leading-snug text-mute">
                      {a.desc}
                    </div>
                    {at ? (
                      <div className="mt-2 text-[11px] font-medium text-[#16a34a]">
                        ✓ {formatDate(at)}
                      </div>
                    ) : (
                      <div className="mt-2 w-full">
                        <div className="h-1.5 overflow-hidden rounded-full bg-[#efeff3]">
                          <div
                            className="h-full rounded-full bg-[#0071e3]"
                            style={{ width: `${(cur / goal) * 100}%` }}
                          />
                        </div>
                        <div className="mt-1 text-[11px] text-mute">
                          {goal > 1 ? `${cur}/${goal} · ` : ""}+{a.xp} <Coin />{" "}
                          · {t.label}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          <p className="text-center text-[14px] text-mute">
            <Link
              href="/leaderboards"
              className="text-[#0071e3] hover:underline"
            >
              Ver la clasificación de la comunidad ›
            </Link>
          </p>
        </div>
      </GameScreen>
    </GameBackdrop>
  );
}

function XpBox({
  emoji,
  label,
  sub,
  xp,
}: {
  emoji: string;
  label: string;
  sub: string;
  xp: number;
}) {
  return (
    <div className="rounded-2xl border border-line bg-white p-4">
      <div className="text-2xl">{emoji}</div>
      <div className="mt-1 text-[14px] font-bold">{label}</div>
      <div className="text-[12px] text-mute">{sub}</div>
      <div className="mt-1 text-lg font-bold text-[#8a5a00]">
        +{xp} <Coin />
      </div>
    </div>
  );
}
