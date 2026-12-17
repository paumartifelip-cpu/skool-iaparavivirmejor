import Link from "next/link";
import Bola from "@/components/ui/Bola";
import { SEASON_START, seasonOf, seasonRange } from "@/lib/game/vm-rules";
import GameStage from "@/components/vm/GameStage";
import VmHome from "@/components/vm/VmHome";
import VmDuo from "@/components/vm/VmDuo";
import VmOverlays from "@/components/vm/VmOverlays";
import { streakOf } from "@/lib/rewards/achievements";
import { requireUser } from "@/lib/auth/auth";
import { balanceOf, serverTime } from "@/lib/rewards/coins";
import { xpOf } from "@/lib/game/game-rank";
import { db } from "@/lib/core/db";
import { timeAgo } from "@/lib/community/social";
import {
  almostThere,
  approvedCount,
  attacksPerDay,
  attacksToday,
  countryName,
  ensureMember,
  mapView,
  myDefenses,
  myRecent,
  teamMembers,
  teamQuietDays,
  mondayOf,
  newUnlocks,
  powersOf,
  unlocksOf,
  vmTick,
  weakest,
  worldNews,
} from "@/lib/game/vm";
import { applyProtectors, protectorsDue, pendingIntros, protectorsOf } from "@/lib/game/vm-cards";
import { duoState } from "@/lib/game/vm-duo";
import { DECAY_AFTER_DAYS, QUESTIONS, TEAMS } from "@/lib/game/vm-rules";
import { flag } from "@/lib/game/world-rules";
import NextGoal from "@/components/game/NextGoal";
import { GOALS } from "@/lib/game/game-path";
import { nextGoal } from "@/lib/game/objectives";
import { EmojiIcon } from "@/components/ui/EmojiText";

export const metadata = { title: "La vuelta al mundo" };

/** La vuelta al mundo: cuatro equipos se pelean por el mapa respondiendo preguntas de los cursos. */
export default async function JuegoPage({ searchParams }: PageProps<"/juego">) {
  const [user, sp] = await Promise.all([requireUser(), searchParams]);
  const admin = user.role === "admin";
  // El mantenimiento del juego y tu equipo/desbloqueos no dependen uno de otro: a la vez.
  const member = ensureMember(user);
  const now = serverTime();
  const week = mondayOf(new Date(now).toISOString().slice(0, 10));
  // También a la vez: mirar (solo leyendo) si toca aplicar protectores; casi nunca, y así no cuesta otra espera.
  const [, team, open, due] = await Promise.all([vmTick(15_000), member, member.then(() => unlocksOf(user)), protectorsDue(user.id, week).catch(() => true)]);
  // Primero lo que apunta cosas; luego todo lo que se lee va a la vez (cada consulta no espera a la anterior).
  if (open.racha && team) await applyProtectors(user.id, week, due);
  const [view, done, max, approved, defenses, waitingRows, playing, news, recent, powers, streakInfo, protectors, notices, unlockScreens, intros, goal, quiet, duo, mates, joined, coins, xp] =
    await Promise.all([
      mapView(team),
      attacksToday(user.id),
      attacksPerDay(user.id),
      approvedCount(),
      myDefenses(user),
      db.prepare("SELECT id, country, deadline FROM vm_attacks WHERE user_id = ? AND status = 'esperando' ORDER BY deadline").all(user.id) as Promise<
        { id: string; country: string; deadline: string }[]
      >,
      db.prepare("SELECT id, country FROM vm_attacks WHERE user_id = ? AND status = 'jugando'").get(user.id) as Promise<
        { id: string; country: string } | undefined
      >,
      worldNews(6),
      myRecent(user.id, 4),
      powersOf(user.id),
      open.racha ? streakOf(user.id) : null,
      team ? protectorsOf(user.id) : 0,
      db
        .prepare("SELECT emoji, title, href, created_at FROM game_notices WHERE user_id = ? AND code LIKE 'vm:%' AND code NOT LIKE 'vm:win:%' AND code NOT LIKE 'vm:lost:%' AND created_at >= datetime('now', '-3 days') ORDER BY created_at DESC LIMIT 4")
        .all(user.id) as Promise<{ emoji: string; title: string; href: string | null; created_at: string }[]>,
      newUnlocks(user),
      open.personajes ? pendingIntros(user) : [],
      // Lo primero que ves: qué hacer ahora (Primeros pasos)
      admin ? null : nextGoal(user.id),
      // Desgaste: si nadie del equipo estudia en 3 días, vuestros países pierden defensa cada noche. Se avisa antes y mientras pasa.
      team ? teamQuietDays(team) : null,
      open.social && team ? duoState(user.id) : null,
      open.social && team ? teamMembers(team) : [],
      team ? (db.prepare("SELECT joined_at FROM vm_members WHERE user_id = ?").get(user.id) as Promise<{ joined_at: string } | undefined>) : undefined,
      // Móvil: la cápsula de datos de la pantalla del mapa
      balanceOf(user.id),
      xpOf(user.id),
    ]);
  // Primera semana (9.2): no se le asusta con el desgaste del equipo; aún está aprendiendo a jugar.
  const firstWeek = !!joined && now - Date.parse(joined.joined_at.replace(" ", "T") + "Z") < 7 * 864e5;
  // La bienvenida dice tu equipo y lo único que hay que hacer.
  const screens = unlockScreens.map((u) =>
    u.code === "libres" && team
      ? { ...u, title: `¡Eres del equipo ${TEAMS[team].name}!`, text: "Cuatro equipos se reparten el mapa del mundo. Toca un país gris, pulsa Atacar y responde 3 preguntas: el primero lo ganas seguro." }
      : u,
  );
  const almost = team ? almostThere(team, view.countries) : [];
  const left = Math.max(0, max - done);
  const enough = approved >= QUESTIONS;
  const waiting = waitingRows.map((r) => ({ ...r, hours: Math.max(0, Math.round((Date.parse(r.deadline.replace(" ", "T") + "Z") - now) / 36e5)) }));
  const vista = team && powers.vista ? weakest(team, powers.vista.value, view.countries) : [];
  const streak = streakInfo?.current ?? 0;

  const ago = (at: string) => timeAgo(at);
  // La temporada del mapa: los días que le quedan (o los que faltan para la primera)
  const today = new Date().toISOString().slice(0, 10);
  const season = seasonOf(today);
  const seasonEnd = season > 0 ? seasonRange(season).to : SEASON_START;
  const seasonDays = Math.max(0, Math.ceil((Date.parse(seasonEnd) - Date.parse(today)) / 864e5));
  const seasonChip = season > 0 ? `T${season} · ${seasonDays} d` : `Pretemporada · ${seasonDays} d`;
  const hud = team ? (
    <>
      <span className="vm-chip" title={left === 1 ? "Te queda 1 ataque hoy" : `Te quedan ${left} ataques hoy`}>
        <span className="flex gap-1">
          {Array.from({ length: max }, (_, i) => (
            <span key={i} className={`h-2 w-2 rounded-full ${i < left ? "bg-white shadow-[0_0_8px_rgba(255,255,255,.6)]" : "bg-white/20"}`} />
          ))}
        </span>
        {left === 1 ? "1 ataque hoy" : `${left} ataques hoy`}
      </span>
      {open.racha && (
        <span className="vm-chip tabular-nums">
          <Bola name="o-racha" size={20} className="-my-1" /> {streak}
          {protectors > 0 && (
            <span className="flex items-center gap-1 text-white/60">
              · <Bola name="o-escudo" size={18} className="-my-1" /> {protectors}
            </span>
          )}
        </span>
      )}
      <Link href="/juego/temporada" className="vm-chip tabular-nums" aria-label="La temporada">
        <Bola name="o-trofeo" size={20} className="-my-1" /> {seasonChip}
      </Link>
      <Link href="/juego/como" className="vm-chip" aria-label="Cómo se juega">
        <span aria-hidden className="text-[17px] font-bold">?</span><span className="sm:hidden"> Cómo se juega</span>
      </Link>
      {admin && (
        <Link href="/juego/admin" className="vm-chip" aria-label="Panel del juego">
          Panel
        </Link>
      )}
    </>
  ) : (
    <>
      <Link href="/juego/como" className="vm-chip" aria-label="Cómo se juega">
        <span aria-hidden className="text-[17px] font-bold">?</span><span className="sm:hidden"> Cómo se juega</span>
      </Link>
      {admin && (
        <Link href="/juego/admin" className="vm-chip" aria-label="Panel del juego">
          Panel
        </Link>
      )}
    </>
  );

  const panel = (
    <div className="space-y-6">
      {vista.length > 0 && (
        <section>
          <p className="text-[12px] font-semibold uppercase tracking-[.18em] text-white/55">Los enemigos más débiles</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {vista.map((v) => (
              <span key={v.id} className="rounded-full bg-white/[.06] px-3 py-1.5 text-[14px] ring-1 ring-white/10">
                {flag(v.id)} {v.name} · cae con {v.defense === 1 ? "1 victoria" : `${v.defense} victorias`}
              </span>
            ))}
          </div>
        </section>
      )}
      <ul className="space-y-3 text-[15px]">
        {notices.map((n, i) => (
          <li key={`n${i}`}>
            {n.href ? (
              <Link href={n.href} className="hover:underline">
                <EmojiIcon emoji={n.emoji} size={20} className="-my-1 mr-1.5 align-middle" />{n.title}
              </Link>
            ) : (
              <span>
                <EmojiIcon emoji={n.emoji} size={20} className="-my-1 mr-1.5 align-middle" />{n.title}
              </span>
            )}
            <span className="ml-2 text-white/40">{ago(n.created_at)}</span>
          </li>
        ))}
        {news.map((n, i) => (
          <li key={i} className="text-white/75">
            <span className="mr-2 inline-block h-2 w-2 rounded-full" style={{ background: TEAMS[n.team]?.color ?? "#fff" }} />
            {n.kind === "leyenda" ? <Bola name="o-sobre-oro" size={20} className="-my-1 mr-1.5 align-middle" /> : n.kind === "defensa" ? <Bola name="o-escudo" size={20} className="-my-1 mr-1.5 align-middle" /> : n.kind === "robo" ? <Bola name="o-ataque" size={20} className="-my-1 mr-1.5 align-middle" /> : null}
            {n.kind === "leyenda"
              ? `${n.user_name ?? "Alguien"} ha sacado un Oro`
              : n.kind === "defensa"
                ? `${n.user_name ?? "Alguien"} ha defendido ${countryName(n.country)}`
                : n.kind === "robo"
                  ? `El equipo ${TEAMS[n.team].name.toLowerCase()} ha robado ${countryName(n.country)}${n.from_team ? ` al ${TEAMS[n.from_team].name.toLowerCase()}` : ""}`
                  : `El equipo ${TEAMS[n.team].name.toLowerCase()} ha conquistado ${countryName(n.country)}`}
            <span className="ml-2 text-white/40">{ago(n.at)}</span>
          </li>
        ))}
        {waiting.map((w) => (
          <li key={w.id}>
            <Link href={`/juego/ataque/${w.id}`} className="text-white/75 hover:underline">
              Tu reto en {flag(w.country)} {countryName(w.country)}: quedan {w.hours} h
            </Link>
          </li>
        ))}
        {recent
          .filter((r) => r.status === "terminado")
          .slice(0, 3)
          .map((r) => (
            <li key={r.id}>
              <Link href={`/juego/ataque/${r.id}`} className="text-white/60 hover:underline">
                {r.won ? <Bola name="o-trofeo" size={20} className="-my-1 align-middle" /> : "·"} {flag(r.country)} {r.countryName}: {r.won ? "ganaste" : "perdiste"}
              </Link>
            </li>
          ))}
        {!notices.length && !news.length && !waiting.length && !recent.length && <li className="text-white/50">Aún no ha pasado nada. ¡Sé el primero en conquistar un país!</li>}
      </ul>
      {duo && <VmDuo state={duo} mates={mates.filter((m) => m.id !== user.id).map((m) => ({ id: m.id, name: m.name }))} />}
    </div>
  );

  // Lo urgente va en una franja fina encima del mapa; lo demás, dentro del mapa.
  const bar = "flex min-h-[52px] items-center justify-between gap-4 rounded-[18px] px-5 max-sm:gap-3 max-sm:px-4 py-2.5 text-[15px] ring-1 transition";
  return (
    <GameStage>
      {/* Durante el recorrido por la escuela no salen: se ven al terminarlo */}
      {(user.tour_step ?? 99) >= 99 && <VmOverlays unlocks={screens} intros={intros} />}
      <h1 className="sr-only">La vuelta al mundo</h1>

      {/* En el móvil, «Tu siguiente paso» va debajo de los bloques (y si es atacar, ya lo dice la tarjeta del reto) */}
      {goal && (
        <div className="pc-hide contents max-sm:hidden">
          <NextGoal goal={goal} total={GOALS.length} />
        </div>
      )}

      {!enough && (
        <p className={`${bar} bg-white/[.06] text-white/75 ring-white/10`}>
          <span>El juego se está preparando: faltan preguntas aprobadas.</span>
          {admin && <Link href="/juego/admin" className="font-semibold underline">Apruébalas en el panel</Link>}
        </p>
      )}

      {!firstWeek && quiet !== null && quiet >= DECAY_AFTER_DAYS - 1 && (
        <Link href="/classroom" className={`${bar} bg-[#ff9f0a]/15 text-white/85 ring-[#ff9f0a]/40 hover:bg-[#ff9f0a]/20`}>
          <span>
            {quiet >= DECAY_AFTER_DAYS
              ? `Vuestros países pierden defensa cada noche: nadie del equipo ha hecho una lección en ${quiet} días.`
              : "Si nadie del equipo hace una lección hoy, esta noche vuestros países empiezan a perder defensa."}
          </span>
          <span className="shrink-0 font-semibold">Hacer una lección →</span>
        </Link>
      )}

      {playing && (
        <Link href={`/juego/ataque/${playing.id}`} className={`${bar} max-sm:hidden vm-white ring-transparent hover:opacity-90`}>
          <span className="font-semibold">
            <span className="max-sm:hidden">Tienes un ataque a medias:</span><span className="sm:hidden">A medias:</span> {flag(playing.country)} {countryName(playing.country)}
          </span>
          <span className="shrink-0 font-semibold">Seguir →</span>
        </Link>
      )}

      {defenses.slice(0, 2).map((d) => {
        const hours = d.deadline ? Math.max(0, Math.round((Date.parse(d.deadline.replace(" ", "T") + "Z") - now) / 36e5)) : 0;
        return (
          <Link key={d.id} href={`/juego/defender/${d.id}`} className={`${bar} max-sm:hidden bg-[#ff453a]/15 ring-[#ff453a]/40 hover:bg-[#ff453a]/25`}>
            <span className="min-w-0 sm:truncate">
              <Bola name="o-ataque" size={22} className="-my-1 mr-1.5 align-middle" />
              <b>{d.attacker ?? "Alguien"} ataca {flag(d.country)} {d.countryName}</b>
              <span className="ml-2 text-white/60 max-sm:hidden">quedan {hours} h · sacó {d.score} puntos</span>
            </span>
            <span className="flex shrink-0 items-center gap-1.5 rounded-full vm-white px-4 py-1.5 text-[14px] font-semibold">
              <Bola name="o-escudo" size={20} className="-my-1 max-sm:hidden" />
              Defender
            </span>
          </Link>
        );
      })}

      <VmHome
        countries={view.countries}
        myTeam={team}
        almost={almost.map((a) => ({ id: a.id, name: a.name, owner: a.owner, done: a.done, max: a.max }))}
        canAttack={!!team && left > 0 && enough && !playing}
        hasStep={!!goal?.href.startsWith("/juego#")}
        playing={playing?.id ?? null}
        canReto={open.retos}
        attacksLeft={left}
        admin={admin}
        hud={hud}
        panel={panel}
        // Desde el Inicio se llega con un país ya elegido (?pais=FR): el mapa abre su ficha
        start={view.countries.some((c) => c.id === sp.pais) ? String(sp.pais) : null}
        panelDot={notices.length > 0 || waiting.length > 0}
        phone={{
          streak,
          coins,
          xp,
          questions: recent.length || playing ? QUESTIONS : 3,
          defense: defenses[0]
            ? {
                id: defenses[0].id,
                title: `${defenses[0].attacker ?? "Alguien"} ataca ${flag(defenses[0].country)} ${defenses[0].countryName}`,
                sub: `Defiéndelo · quedan ${defenses[0].deadline ? Math.max(0, Math.round((Date.parse(defenses[0].deadline.replace(" ", "T") + "Z") - now) / 36e5)) : 0} h`,
              }
            : null,
          playingCountry: playing?.country ?? null,
          extra: goal && (goal.state === "reclamar" || !goal.href.startsWith("/juego#")) ? <NextGoal goal={goal} total={GOALS.length} /> : null,
          prize: goal?.state === "reclamar",
        }}
      />
    </GameStage>
  );
}
