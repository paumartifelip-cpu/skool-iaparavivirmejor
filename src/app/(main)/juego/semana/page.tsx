import PathLocked from "@/components/game/PathLocked";
import { learnedOf, pathGate } from "@/lib/game-path";
import Avatar from "@/components/Avatar";
import PlayerCardView from "@/components/club/PlayerCardView";
import WeeklyReward from "@/components/club/WeeklyReward";
import GameScreen from "@/components/game/GameScreen";
import { requireUser } from "@/lib/auth";
import { LEAGUES } from "@/lib/coins";
import { playerCard } from "@/lib/player-card";
import { lastWeekStar, pastStars, settleStar, STAR_PRIZE, starRace, WEEKLY_REWARDS, weeklyRewardState } from "@/lib/weekly";

export const metadata = { title: "Tu semana" };

export default async function SemanaPage() {
  const user = await requireUser();
  const gate = pathGate(user, "semana");
  if (gate) return <PathLocked step={gate} lessons={learnedOf(user.id).lessons} />;
  settleStar();
  const st = weeklyRewardState(user.id);
  const star = lastWeekStar();
  const starCard = star ? playerCard(star.user_id) : null;
  const race = starRace(5);
  const past = pastStars(6).filter((s) => s.week !== star?.week);

  return (
    <GameScreen
      eyebrow="Cada lunes"
      title="Tu semana"
      steps={[
        ["Aprende durante la semana", "Cada moneda que ganas aprendiendo sube tu liga."],
        ["El lunes, recompensas", "Cuanto más alta acabes, mejor premio."],
        ["Y un alumno de la semana", `Quien más aprendió: ${STAR_PRIZE} monedas y carta especial.`],
      ]}
    >
      <WeeklyReward league={st.league} coins={st.reward.coins} pack={st.reward.pack} claimed={st.claimed} available={st.available} />

      {/* Tabla de premios por liga */}
      <section>
        <h2 className="text-[22px] font-bold tracking-[-0.01em]">Lo que da cada liga</h2>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
          {LEAGUES.map((l) => {
            const r = WEEKLY_REWARDS[l.name];
            const mine = l.name === st.league.name && st.coins > 0;
            return (
              <div key={l.name} className={`rounded-[22px] p-4 text-center ring-1 ${mine ? "bg-white/15 ring-white" : "bg-white/[.05] ring-white/10"}`}>
                <p className="text-[36px]">{l.emoji}</p>
                <p className="font-bold">{l.name}</p>
                <p className="text-[13px] text-white/60">desde {l.min} monedas</p>
                <p className="mt-2 text-[14px] font-semibold">
                  {r.coins} monedas{r.pack ? ` + ${r.pack === "grande" ? "sobre grande" : "sobre"}` : ""}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Alumno de la semana */}
      <section className="grid items-center gap-8 overflow-hidden rounded-[32px] bg-[radial-gradient(circle_at_30%_20%,rgba(255,215,106,.25),transparent_55%),linear-gradient(160deg,#1c1c1c,#000)] p-8 ring-1 ring-[#ffd76a]/30 md:grid-cols-[auto_1fr] md:p-10">
        {starCard ? (
          <PlayerCardView card={starCard} size="md" />
        ) : (
          <div className="grid h-[340px] w-[240px] place-items-center rounded-[22px] bg-white/[.05] text-[80px]">⭐</div>
        )}
        <div>
          <p className="text-[13px] font-semibold uppercase tracking-[.22em] text-[#ffd76a]">⭐ Alumno de la semana</p>
          <h2 className="mt-2 text-[36px] font-bold leading-[1.05] tracking-[-0.03em]">{star ? star.name : "El lunes sale el primero"}</h2>
          <p className="mt-2 text-[17px] text-white/70">
            {star
              ? `Ganó ${star.coins} monedas aprendiendo la semana pasada. Lleva la carta negra y dorada toda esta semana.`
              : "Quien más aprenda esta semana será el primer alumno de la semana."}
          </p>
          <h3 className="mt-6 text-[15px] font-semibold text-white/60">Quién va primero esta semana</h3>
          {race.length === 0 ? (
            <p className="mt-2 text-white/60">Nadie todavía. ¡Es tu momento!</p>
          ) : (
            <ol className="mt-2 space-y-2">
              {race.map((r, i) => (
                <li key={r.id} className="flex items-center gap-3">
                  <span className="w-5 text-center font-bold text-white/50">{i + 1}</span>
                  <Avatar user={r} size={32} />
                  <span className={`flex-1 truncate ${r.id === user.id ? "font-bold text-[#ffd76a]" : ""}`}>{r.name}</span>
                  <b className="tabular-nums">{r.coins}</b>
                </li>
              ))}
            </ol>
          )}
          {past.length > 0 && (
            <div className="mt-6 flex items-center gap-2">
              <span className="text-[13px] text-white/50">Anteriores:</span>
              <div className="flex -space-x-2">
                {past.map((p) => (
                  <span key={p.week} title={`${p.name} · ${p.week}`} className="rounded-full ring-2 ring-black">
                    <Avatar user={{ id: p.user_id, name: p.name, avatar: p.avatar }} size={30} />
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>
    </GameScreen>
  );
}
