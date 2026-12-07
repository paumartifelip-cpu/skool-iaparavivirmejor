import Image from "next/image";
import Link from "next/link";
import VmHome from "@/components/vm/VmHome";
import VmDuo from "@/components/vm/VmDuo";
import VmOverlays from "@/components/vm/VmOverlays";
import { streakOf } from "@/lib/rewards/achievements";
import { requireUser } from "@/lib/auth/auth";
import { serverTime } from "@/lib/rewards/coins";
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
  myCards,
  myDefenses,
  myRecent,
  teamMembers,
  teamQuietDays,
  fiveOf,
  mondayOf,
  newUnlocks,
  powersOf,
  unlocksOf,
  vmTick,
  weakest,
  worldNews,
} from "@/lib/game/vm";
import { applyProtectors, autoFive, pendingIntros, protectorsOf, unopenedPacks } from "@/lib/game/vm-cards";
import { duoState } from "@/lib/game/vm-duo";
import { DECAY_AFTER_DAYS, QUESTIONS, stageLabel, TEAMS } from "@/lib/game/vm-rules";
import { flag } from "@/lib/game/world-rules";
import NextGoal from "@/components/game/NextGoal";
import { GOALS } from "@/lib/game/game-path";
import { nextGoal } from "@/lib/game/objectives";

export const metadata = { title: "La vuelta al mundo" };

/** La vuelta al mundo: cuatro equipos se pelean por el mapa respondiendo preguntas de los cursos. */
export default async function JuegoPage() {
  const user = await requireUser();
  const admin = user.role === "admin";
  await vmTick(15_000);
  const now = serverTime();
  const team = await ensureMember(user);
  const open = await unlocksOf(user);
  // Primero lo que apunta cosas; luego todo lo que se lee va a la vez (cada consulta no espera a la anterior).
  await Promise.all([
    open.personajes ? autoFive(user.id) : null,
    open.racha && team ? applyProtectors(user.id, mondayOf(new Date(now).toISOString().slice(0, 10))) : null,
  ]);
  const [view, done, max, approved, defenses, waitingRows, playing, news, recent, powers, five, mine, packs, streakInfo, protectors, notices, unlockScreens, intros, goal, quiet] =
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
      open.personajes ? fiveOf(user.id) : ([] as string[]),
      open.personajes ? myCards(user.id) : ([] as Awaited<ReturnType<typeof myCards>>),
      unopenedPacks(user.id),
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
    ]);
  const almost = team ? almostThere(team, view.countries) : [];
  const left = Math.max(0, max - done);
  const enough = approved >= QUESTIONS;
  const waiting = waitingRows.map((r) => ({ ...r, hours: Math.max(0, Math.round((Date.parse(r.deadline.replace(" ", "T") + "Z") - now) / 36e5)) }));
  const vista = team && powers.vista ? weakest(team, powers.vista.value, view.countries) : [];
  // En el orden en que los has puesto
  const cards = five.map((id) => mine.find((c) => c.id === id)).filter((c) => !!c);
  const streak = streakInfo?.current ?? 0;

  return (
    <div className="space-y-10">
      <VmOverlays unlocks={unlockScreens} intros={intros} />

      <section className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <p className="text-[13px] font-medium uppercase tracking-[.22em] text-white/45">La vuelta al mundo</p>
          <h1 className="mt-2 text-[44px] font-semibold leading-[1.02] tracking-[-0.04em] sm:text-[60px]">
            {team ? (
              <>
                Conquista el mundo
                <br />
                <span style={{ color: TEAMS[team].color }}>con el equipo {TEAMS[team].name.toLowerCase()}</span>
              </>
            ) : (
              "El mapa del mundo"
            )}
          </h1>
        </div>
        {team && (
          <div className="flex items-center gap-8">
            <div>
              <p className="flex gap-1.5">
                {Array.from({ length: max }, (_, i) => (
                  <span key={i} className={`h-3 w-3 rounded-full ${i < left ? "bg-white/95 shadow-[0_0_10px_rgba(255,255,255,.6)]" : "bg-white/15"}`} />
                ))}
              </p>
              <p className="mt-2 text-[14px] text-white/55">{left === 1 ? "Te queda 1 ataque hoy" : `Te quedan ${left} ataques hoy`}</p>
            </div>
            {open.racha && (
              <div>
                <p className="text-[28px] font-light leading-none tabular-nums">🔥 {streak}</p>
                <p className="mt-1 text-[14px] text-white/55">
                  días de racha{protectors > 0 ? ` · 🛡️ ${protectors}` : ""}
                </p>
              </div>
            )}
          </div>
        )}
      </section>

      {goal && <NextGoal goal={goal} total={GOALS.length} big />}

      {quiet !== null && quiet >= DECAY_AFTER_DAYS - 1 && (
        <Link href="/classroom" className="block rounded-[22px] bg-[#ff9f0a]/15 p-5 text-[16px] text-white/85 ring-1 ring-[#ff9f0a]/40 hover:bg-[#ff9f0a]/20">
          {quiet >= DECAY_AFTER_DAYS
            ? `⚠️ Vuestros países pierden defensa cada noche: nadie del equipo ha hecho una lección en ${quiet} días. Haz una lección y se para. →`
            : "⏳ Si nadie del equipo hace una lección hoy, esta noche vuestros países empiezan a perder defensa. Haz una y lo evitas. →"}
        </Link>
      )}

      <p className="-mt-4 flex flex-wrap gap-5 text-[15px] text-white/60">
        <Link href="/juego/como" className="hover:text-white">❓ Cómo se juega</Link>
        {admin && <Link href="/juego/admin" className="hover:text-white">🛠️ Panel del juego</Link>}
      </p>

      {!enough && (
        <p className="rounded-[22px] bg-white/[.06] p-5 text-[16px] text-white/75 ring-1 ring-white/10">
          🛠️ El juego se está preparando: faltan preguntas aprobadas. {admin && <Link href="/juego/admin" className="underline">Apruébalas en el panel.</Link>}
        </p>
      )}

      {playing && (
        <Link href={`/juego/ataque/${playing.id}`} className="flex items-center justify-between rounded-[22px] vm-white p-5 transition hover:scale-[1.01]">
          <span className="text-[17px] font-semibold">
            Tienes un ataque a medias: {flag(playing.country)} {countryName(playing.country)}
          </span>
          <span className="font-semibold">Seguir →</span>
        </Link>
      )}

      {defenses.length > 0 && (
        <section className="space-y-3">
          <p className="text-[13px] font-medium uppercase tracking-[.2em] text-[#ff8a80]">Te necesitan</p>
          {defenses.map((d) => {
            const hours = d.deadline ? Math.max(0, Math.round((Date.parse(d.deadline.replace(" ", "T") + "Z") - now) / 36e5)) : 0;
            return (
              <Link
                key={d.id}
                href={`/juego/defender/${d.id}`}
                className="flex items-center justify-between gap-4 rounded-[22px] bg-[#ff453a]/15 p-5 ring-1 ring-[#ff453a]/40 transition hover:bg-[#ff453a]/25"
              >
                <span>
                  <span className="block text-[17px] font-semibold">
                    ⚔️ {d.attacker ?? "Alguien"} ataca {flag(d.country)} {d.countryName}
                  </span>
                  <span className="mt-0.5 block text-[14px] text-white/60">Quedan {hours} h · sacó {d.score} puntos</span>
                </span>
                <span className="rounded-full vm-white px-5 py-2.5 text-[15px] font-semibold">Defender</span>
              </Link>
            );
          })}
        </section>
      )}

      <VmHome
        countries={view.countries}
        myTeam={team}
        almost={almost.map((a) => ({ id: a.id, name: a.name, owner: a.owner, done: a.done, max: a.max }))}
        canAttack={!!team && left > 0 && enough && !playing}
        canReto={open.retos}
        attacksLeft={left}
        admin={admin}
      />

      {vista.length > 0 && (
        <section>
          <p className="text-[13px] font-medium uppercase tracking-[.2em] text-white/45">👁️ Los enemigos más débiles</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {vista.map((v) => (
              <span key={v.id} className="rounded-full bg-white/[.06] px-4 py-2 text-[15px] ring-1 ring-white/10">
                {flag(v.id)} {v.name} · cae con {v.defense === 1 ? "1 victoria" : `${v.defense} victorias`}
              </span>
            ))}
          </div>
        </section>
      )}

      <div className="grid gap-10 lg:grid-cols-[1.1fr_1fr]">
        <section>
          <p className="text-[13px] font-medium uppercase tracking-[.2em] text-white/45">Los equipos</p>
          <ol className="mt-4 space-y-3">
            {[...view.teams]
              .sort((a, b) => b.countries - a.countries)
              .map((t, i) => (
                <li key={t.id} className="flex items-center gap-4">
                  <span className="w-5 text-[15px] tabular-nums text-white/40">{i + 1}</span>
                  <span className="h-3 w-3 rounded-full" style={{ background: TEAMS[t.id].color }} />
                  <span className={`flex-1 text-[17px] ${t.id === team ? "font-semibold" : "text-white/80"}`}>Equipo {TEAMS[t.id].name}</span>
                  <span className="text-[17px] tabular-nums">{t.countries}</span>
                  <span className="w-16 text-[13px] text-white/45">países</span>
                </li>
              ))}
          </ol>
        </section>

        <section>
          <p className="text-[13px] font-medium uppercase tracking-[.2em] text-white/45">Lo último</p>
          <ul className="mt-4 space-y-3 text-[15px]">
            {notices.map((n, i) => (
              <li key={`n${i}`}>
                {n.href ? (
                  <Link href={n.href} className="hover:underline">
                    {n.emoji} {n.title}
                  </Link>
                ) : (
                  <span>
                    {n.emoji} {n.title}
                  </span>
                )}
                <span className="ml-2 text-white/40">{timeAgo(n.created_at)}</span>
              </li>
            ))}
            {news.map((n, i) => (
              <li key={i} className="text-white/75">
                <span className="mr-2 inline-block h-2 w-2 rounded-full" style={{ background: TEAMS[n.team]?.color ?? "#fff" }} />
                {n.kind === "leyenda"
                  ? `🌟 ${n.user_name ?? "Alguien"} ha sacado un Icono`
                  : n.kind === "defensa"
                    ? `🛡️ ${n.user_name ?? "Alguien"} ha defendido ${countryName(n.country)}`
                    : n.kind === "robo"
                      ? `⚔️ El equipo ${TEAMS[n.team].name.toLowerCase()} ha robado ${countryName(n.country)}${n.from_team ? ` al ${TEAMS[n.from_team].name.toLowerCase()}` : ""}`
                      : `🚩 El equipo ${TEAMS[n.team].name.toLowerCase()} ha conquistado ${countryName(n.country)}`}
                <span className="ml-2 text-white/40">{timeAgo(n.at)}</span>
              </li>
            ))}
            {waiting.map((w) => (
              <li key={w.id}>
                <Link href={`/juego/ataque/${w.id}`} className="text-white/75 hover:underline">
                  ⏳ Tu reto en {flag(w.country)} {countryName(w.country)}: quedan {w.hours} h
                </Link>
              </li>
            ))}
            {recent
              .filter((r) => r.status === "terminado")
              .slice(0, 3)
              .map((r) => (
                <li key={r.id}>
                  <Link href={`/juego/ataque/${r.id}`} className="text-white/60 hover:underline">
                    {r.won ? "🏆" : "·"} {flag(r.country)} {r.countryName}: {r.won ? "ganaste" : "perdiste"}
                  </Link>
                </li>
              ))}
            {!notices.length && !news.length && !waiting.length && !recent.length && <li className="text-white/50">Aún no ha pasado nada. ¡Sé el primero en conquistar un país!</li>}
          </ul>
        </section>
      </div>

      {open.social && team && <VmDuo state={await duoState(user.id)} mates={(await teamMembers(team)).filter((m) => m.id !== user.id).map((m) => ({ id: m.id, name: m.name }))} />}

      {open.personajes && (
        <section>
          <div className="flex items-end justify-between">
            <p className="text-[13px] font-medium uppercase tracking-[.2em] text-white/45">Tus 5</p>
            <Link href="/juego/personajes" className="text-[15px] text-white/70 hover:text-white">
              {packs > 0 ? `Abrir ${packs === 1 ? "1 sobre" : `${packs} sobres`} →` : "Cambiar →"}
            </Link>
          </div>
          <div className="mt-4 grid grid-cols-5 gap-3">
            {Array.from({ length: 5 }, (_, i) => cards[i]).map((c, i) => (
              <Link
                key={c?.id ?? `e${i}`}
                href="/juego/personajes"
                className="ps-sel group relative aspect-[3/4] overflow-hidden rounded-[18px] bg-white/[.05] ring-1 ring-white/10"
              >
                {c?.image && <Image src={c.image} alt={c.name} fill sizes="200px" unoptimized className="object-cover" />}
                {c && (
                  <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 to-transparent p-2 pt-8 text-[12px] leading-tight">
                    <b className="block truncate text-[13px]">{c.name}</b>
                    <span className="text-white/65">{stageLabel(c.level)}</span>
                  </span>
                )}
                {!c && <span className="absolute inset-0 grid place-items-center text-[28px] text-white/25">+</span>}
              </Link>
            ))}
          </div>
        </section>
      )}

    </div>
  );
}