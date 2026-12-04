import GameBackdrop from "@/components/game/GameBackdrop";
import GameScreen from "@/components/game/GameScreen";
import { cached } from "@/lib/memo";
import Coin from "@/components/coins/Coin";
import Link from "next/link";
import Avatar from "@/components/Avatar";
import LevelNamesEditor from "@/components/leaderboards/LevelNamesEditor";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  LEVEL_POINTS,
  levelFor,
  parseLevelNames,
  pointsToNext,
} from "@/lib/levels";
import { getCommunity } from "@/lib/queries";
import { listMembers, pointsOf } from "@/lib/social";
import {
  coinBoard,
  LEAGUE_PRIZES,
  LEAGUES,
  leagueFor,
  monthSince,
  settleLastWeek,
  weekStanding,
  weekWindow,
  type CoinRow,
} from "@/lib/coins";

export default async function LeaderboardsPage() {
  const user = await requireUser();
  const isAdmin = user.role === "admin";
  const names = parseLevelNames(getCommunity().level_names);
  const points = pointsOf(user.id);
  const level = levelFor(points);
  const toNext = pointsToNext(points);
  const members = listMembers();
  const perLevel = LEVEL_POINTS.map(
    (_, i) => members.filter((m) => levelFor(m.points) === i + 1).length,
  );
  const courses = db
    .prepare(
      "SELECT title, min_level FROM courses WHERE access = 'level' AND published = 1 ORDER BY position",
    )
    .all() as { title: string; min_level: number }[];
  const unlocks = (lvl: number) => courses.filter((c) => c.min_level === lvl);
  settleLastWeek();
  const week = weekWindow();
  const me = weekStanding(user.id);
  const progress =
    toNext === null
      ? 100
      : ((points - LEVEL_POINTS[level - 1]) /
          (LEVEL_POINTS[level] - LEVEL_POINTS[level - 1])) *
        100;

  return (
    <GameBackdrop>
      <GameScreen
        eyebrow="Niveles y liga"
        title="Clasificación"
        steps={[
          [
            "Gana monedas aprendiendo",
            "Lecciones, tests, cursos y «me gusta».",
          ],
          ["Sube de nivel", "Las monedas ganadas nunca bajan, aunque gastes."],
          [
            "Compite cada semana",
            "La liga se reinicia los lunes, con premios.",
          ],
        ]}
      >
        <div className="space-y-6">
          <section className="grid gap-6 rounded-2xl border border-line bg-white p-6 md:grid-cols-[260px_1fr]">
            <div className="flex flex-col items-center text-center">
              <Avatar user={user} size={120} level={level} link={false} />
              <div className="mt-3 text-xl font-bold">{user.name}</div>
              <div className="text-[15px] text-[#0071e3]">
                Nivel {level} · {names[level - 1]}
              </div>
              <div className="mt-3 h-2 w-48 overflow-hidden rounded-full bg-[#ececf0]">
                <div
                  className="h-full rounded-full bg-[#0071e3]"
                  style={{ width: `${Math.max(3, progress)}%` }}
                />
              </div>
              <div className="mt-2 text-[13px] text-mute">
                {toNext === null
                  ? "¡Nivel máximo! 🏆"
                  : `Te faltan ${toNext} monedas para subir de nivel`}
              </div>
            </div>
            <div>
              <div className="mb-2 flex items-center justify-between">
                <h2 className="font-bold">Niveles</h2>
                {isAdmin && <LevelNamesEditor names={names} />}
              </div>
              <ul className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
                {names.map((n, i) => {
                  const lvl = i + 1;
                  const pct = members.length
                    ? Math.round((perLevel[i] / members.length) * 100)
                    : 0;
                  const u = unlocks(lvl);
                  return (
                    <li
                      key={i}
                      className={`flex items-start gap-3 rounded-lg p-1.5 ${lvl === level ? "bg-[#e8f1fc]" : ""}`}
                    >
                      <span
                        className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-sm font-bold ${
                          lvl <= level
                            ? "bg-[#0071e3] text-white"
                            : "bg-[#ececf0] text-mute"
                        }`}
                      >
                        {lvl <= level ? lvl : "🔒"}
                      </span>
                      <div className="min-w-0 text-[14px] leading-tight">
                        <div className="font-bold">
                          Nivel {lvl} · {n}
                        </div>
                        <div className="text-[12px] text-mute">
                          {LEVEL_POINTS[i]} monedas · {pct}% de los miembros
                        </div>
                        {u.length > 0 && (
                          <div className="text-[12px] text-[#0071e3]">
                            Desbloquea: {u.map((c) => c.title).join(", ")}
                          </div>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          </section>

          <p className="text-center text-[14px] text-mute">
            Las monedas que ganas te suben de nivel y cuentan para la
            clasificación. Gastarlas en la{" "}
            <Link href="/tienda" className="text-[#0071e3] hover:underline">
              tienda
            </Link>{" "}
            no te hace bajar.
          </p>

          {/* Liga semanal */}
          <section className="rounded-2xl border border-line bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-[20px] font-bold">🏆 Liga de la semana</h2>
              <span className="text-[14px] text-mute">
                Se reinicia en {endsIn(week.endsAt)} · premios 🥇{" "}
                {LEAGUE_PRIZES[0]} · 🥈 {LEAGUE_PRIZES[1]} · 🥉{" "}
                {LEAGUE_PRIZES[2]} <Coin />
              </span>
            </div>
            <p className="mt-1 text-[15px]">
              Vas <b>{me.rank}º</b> con{" "}
              <b>
                {me.coins} <Coin />
              </b>{" "}
              esta semana, en la liga{" "}
              <b style={{ color: me.league.color }}>
                {me.league.emoji} {me.league.name}
              </b>
              .
            </p>
            <ul className="mt-3 flex flex-wrap gap-2 text-[13px]">
              {LEAGUES.map((l) => (
                <li
                  key={l.name}
                  className="rounded-full border px-3 py-1"
                  style={
                    l.name === me.league.name
                      ? {
                          borderColor: l.color,
                          background: `${l.color}1f`,
                          fontWeight: 700,
                        }
                      : { borderColor: "#e5e5ea" }
                  }
                >
                  {l.emoji} {l.name} · {l.min}+
                </li>
              ))}
            </ul>
          </section>

          <div className="grid gap-6 md:grid-cols-3">
            <Board
              title="Esta semana"
              rows={cached(`coins:${week.since}`, 30_000, () =>
                coinBoard(week.since),
              )}
              meId={user.id}
              league
            />
            <Board
              title="Este mes"
              rows={cached(`coins:${monthSince()}`, 30_000, () =>
                coinBoard(monthSince()),
              )}
              meId={user.id}
            />
            <Board
              title="Desde siempre"
              rows={cached("coins:all", 30_000, () => coinBoard(null))}
              meId={user.id}
            />
          </div>
        </div>
      </GameScreen>
    </GameBackdrop>
  );
}

function endsIn(iso: string) {
  const ms = Date.parse(iso) - Date.now();
  const d = Math.floor(ms / 864e5);
  const h = Math.floor((ms % 864e5) / 36e5);
  return d > 0 ? `${d} d ${h} h` : `${h} h`;
}

function Board({
  title,
  rows,
  meId,
  league = false,
}: {
  title: string;
  rows: CoinRow[];
  meId: string;
  league?: boolean;
}) {
  return (
    <section className="rounded-2xl border border-line bg-white p-5">
      <h3 className="mb-3 font-bold">{title}</h3>
      {rows.length === 0 ? (
        <p className="text-sm text-mute">
          Nadie ha ganado monedas todavía. ¡Completa una lección y estrena la
          tabla!
        </p>
      ) : (
        <ol className="space-y-2.5">
          {rows.map((r, i) => (
            <li
              key={r.id}
              className={`flex items-center gap-3 rounded-lg text-[15px] ${r.id === meId ? "bg-accent/10 px-1" : ""}`}
            >
              <span className="w-6 text-center font-bold text-mute">
                {["🥇", "🥈", "🥉"][i] ?? i + 1}
              </span>
              <Avatar user={r} size={32} />
              <Link
                href={`/members/${r.id}`}
                className="min-w-0 flex-1 truncate font-medium hover:underline"
              >
                {r.name}
              </Link>
              {league && (
                <span title={`Liga ${leagueFor(r.coins).name}`}>
                  {leagueFor(r.coins).emoji}
                </span>
              )}
              <span className="font-bold text-[#8a5a00]">
                {r.coins} <Coin />
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
