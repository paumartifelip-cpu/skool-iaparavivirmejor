import GameBackdrop from "@/components/game/GameBackdrop";
import GameScreen from "@/components/game/GameScreen";
import GameTabsBar from "@/components/game/GameTabsBar";
import Coin from "@/components/rewards/coins/Coin";
import Link from "next/link";
import Avatar from "@/components/ui/Avatar";
import Quests from "@/components/rewards/Quests";
import {
  ACHIEVEMENTS,
  earnedAchievements,
  statsOf,
  streakOf,
} from "@/lib/rewards/achievements";
import { requireUser } from "@/lib/auth/auth";
import { rankView } from "@/lib/game/game-rank";
import { schoolDay } from "@/lib/core/today";
import { balanceOf, RESCUE_PRICE, rescueOffer } from "@/lib/rewards/coins";
import RescueButton from "@/components/rewards/coins/RescueButton";
import { formatDate } from "@/lib/core/site";
import { TIER } from "@/lib/rewards/tiers";

export default async function LogrosPage() {
  const user = await requireUser();
  const rank = await rankView(user.id);
  const level = rank.rank + 1;
  const stats = await statsOf(user.id);
  const streak = await streakOf(user.id);
  // El rescate de racha también aquí (la tienda puede estar aún cerrada).
  const rescue = await rescueOffer(user.id);
  const coins = await balanceOf(user.id);
  const earned = new Map(
    (await earnedAchievements(user.id)).map((e) => [e.code, e.earned_at]),
  );
  const progress = ((rank.xp - rank.from) / (rank.to - rank.from)) * 100;

  // Últimas 5 semanas de actividad, de lunes a domingo: la última fila es la semana de hoy
  const active = new Set(streak.days);
  const today = new Date(schoolDay() + "T00:00:00Z"); // hoy en hora de España
  const monday = today.getTime() - ((today.getUTCDay() + 6) % 7) * 864e5;
  const cells = Array.from({ length: 35 }, (_, i) => new Date(monday - 28 * 864e5 + i * 864e5).toISOString().slice(0, 10));
  const todayKey = today.toISOString().slice(0, 10);

  return (
    <GameBackdrop>
      <GameTabsBar />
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
                  {rank.emoji} Rango {rank.label}
                </div>
                <div className="text-[14px] text-mute">
                  {rank.xp} puntos de rango (salen de cada lección, partida y día que entras; nunca bajan)
                </div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#ececf0]">
                  <div
                    className="h-full rounded-full bg-[#0071e3]"
                    style={{ width: `${Math.max(3, progress)}%` }}
                  />
                </div>
                <div className="mt-1 text-[12px] text-mute">
                  Te faltan {rank.left} puntos para {rank.next}. Cuanto más alto el rango, más monedas te da el juego.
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
                {rescue && (
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-[13px]">
                    <span>🛟 ¿Te saltaste un día? Recupera tu racha de {rescue.streak}:</span>
                    <RescueButton price={RESCUE_PRICE} canAfford={coins >= RESCUE_PRICE} streak={rescue.streak} />
                  </div>
                )}
              </div>
            </div>
            <div>
              <div className="mb-1.5 text-[12px] font-bold uppercase tracking-wide text-mute">
                Últimas 5 semanas
              </div>
              {/* Colores con style: el modo oscuro del juego apaga los fondos claros (#f…) y el naranja dejaba de verse */}
              <div className="grid w-fit grid-cols-7 gap-1.5">
                {["L", "M", "X", "J", "V", "S", "D"].map((w) => (
                  <span key={w} className="w-8 text-center text-[11px] font-semibold text-mute">
                    {w}
                  </span>
                ))}
                {cells.map((d) => {
                  const on = active.has(d);
                  const isToday = d === todayKey;
                  const future = d > todayKey;
                  return (
                    <span
                      key={d}
                      title={`${Number(d.slice(8))}/${Number(d.slice(5, 7))}${on ? " · día de racha 🔥" : ""}`}
                      className={`grid h-8 w-8 place-items-center rounded-lg text-[12px] tabular-nums ${on ? "font-bold" : "text-mute"} ${future ? "opacity-30" : ""}`}
                      style={{
                        ...(on
                          ? { background: "linear-gradient(135deg, #ffb020, #ff5a00)", color: "#fff", boxShadow: "0 0 12px rgba(255,120,0,.55)" }
                          : { background: "rgba(255,255,255,.06)" }),
                        ...(isToday ? { outline: "2px solid #fff", outlineOffset: 2 } : {}),
                      }}
                    >
                      {Number(d.slice(8))}
                    </span>
                  );
                })}
              </div>
              <div className="mt-2 flex items-center gap-3 text-[11px] text-mute">
                <span className="flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-sm" style={{ background: "linear-gradient(135deg, #ffb020, #ff5a00)" }} /> Día con racha
                </span>
                <span className="flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-sm ring-1 ring-[rgb(255,255,255)]" /> Hoy
                </span>
              </div>
            </div>
          </section>

          <Quests />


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
