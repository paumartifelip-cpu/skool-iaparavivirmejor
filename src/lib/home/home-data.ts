import "server-only";
import { courseLocked } from "@/lib/auth/access";
import type { User } from "@/lib/auth/auth";
import { db } from "@/lib/core/db";
import { defer } from "@/lib/core/defer";
import { cached } from "@/lib/core/memo";
import { formalTitle } from "@/lib/core/text";
import { schoolDay } from "@/lib/core/today";
import { LESSON_KEY } from "@/lib/courses/copies";
import { masterCourseTitle, masterLessonTitle } from "@/lib/courses/master";
import { listEvents, touchUser } from "@/lib/community/social";
import { pathOf } from "@/lib/game/game-path";
import { nextGoal } from "@/lib/game/objectives";
import { passReady } from "@/lib/game/passport";
import { eggStateOf } from "@/lib/game/streak-egg-server";
import { approvedCount, attacksPerDay, attacksToday, countryName, countryOf, mapView, myDefenses, teamOf, teamQuietDays, type MapCountry } from "@/lib/game/vm";
import { welcomeBack } from "@/lib/game/unlocks";
import { albumPending } from "@/lib/game/vm-album";
import { unopenedPacks } from "@/lib/game/vm-cards";
import { MAX_OPEN_RETOS, QUESTIONS, TEAMS, type TeamId } from "@/lib/game/vm-rules";
import { flag } from "@/lib/game/world-rules";
import { buildHome, type Home, type HomeCountry, type HomeCourse, type HomeFacts, type HomeGame } from "@/lib/home/home-rules";
import { balanceOf, chestReadyAt, RESCUE_PRICE, rescueOffer } from "@/lib/rewards/coins";
import { dailyState } from "@/lib/rewards/quests";

/**
 * Junta lo que hace falta saber de un alumno para su Inicio. Las reglas (qué sale y en qué orden) están en home-rules.ts.
 * Todo se pide a la vez: lo que es igual para todos (cursos, lecciones, calendario) se guarda un rato en memoria.
 */

type CourseRow = { id: string; title: string; shelf: string | null; cover: string | null; position: number; created_at: string; access: string; min_level: number; unlock_days: number; after_course: string | null; premiere_at: string | null };
type LessonRow = { id: string; course_id: string; title: string; key: string; quiz: number };

/** Cursos que puede ver un alumno y sus lecciones, en orden. Igual para todos. */
const catalog = () =>
  cached(
    "home:catalog",
    60_000,
    async () => {
      const [courses, lessons] = await Promise.all([
        db
          .prepare(
            "SELECT id, title, shelf, cover, position, created_at, access, min_level, unlock_days, after_course, premiere_at FROM courses WHERE published = 1 AND access <> 'private' ORDER BY position, created_at",
          )
          .all() as Promise<CourseRow[]>,
        db
          .prepare(
            `SELECT l.id, l.course_id, l.title, ${LESSON_KEY("l")} AS key, EXISTS (SELECT 1 FROM quiz_questions q WHERE q.lesson_id = l.id)::int AS quiz
             FROM lessons l JOIN modules m ON m.id = l.module_id WHERE l.published = 1 ORDER BY m.position, m.id, l.position, l.id`,
          )
          .all() as Promise<LessonRow[]>,
      ]);
      const by = new Map<string, LessonRow[]>();
      for (const l of lessons) (by.get(l.course_id) ?? by.set(l.course_id, []).get(l.course_id)!).push(l);
      return { courses, by };
    },
    ["courses", "lessons", "modules", "quiz_questions"],
  );

const events = () => cached("home:events", 60_000, listEvents, ["events"]);
/** Lo último que ha publicado un administrador (sin lo fijado, que es la bienvenida). */
const lastNews = () =>
  cached(
    "home:news",
    60_000,
    async () =>
      ((await db
        .prepare("SELECT p.id, p.title, p.created_at FROM posts p JOIN users u ON u.id = p.user_id WHERE u.role = 'admin' AND p.pinned = 0 ORDER BY p.created_at DESC LIMIT 1")
        .get()) as { id: string; title: string; created_at: string } | undefined) ?? { id: "", title: "", created_at: "2000-01-01 00:00:00" },
    ["posts", "users"],
  );
const approved = () => cached("home:approved", 300_000, approvedCount, ["game_questions"]);

const utc = (s: string) => Date.parse(s.replace(" ", "T") + (s.endsWith("Z") ? "" : "Z"));

/** La próxima clase que aún no ha terminado (las semanales se repiten a la misma hora de España aunque cambie el horario de verano). */
export function nextEvent(rows: { title: string; starts_at: string; duration_min: number; recurrence: string }[], now: number) {
  const hourIn = (t: number) => Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Madrid", hour: "2-digit", hourCycle: "h23" }).format(t));
  let best: { title: string; start: number; end: number } | null = null;
  for (const e of rows) {
    const first = Date.parse(e.starts_at);
    if (Number.isNaN(first)) continue;
    const dur = e.duration_min * 6e4;
    let start = first;
    if (e.recurrence === "weekly" && start + dur <= now) {
      start += Math.ceil((now - dur - start + 1) / (7 * 864e5)) * 7 * 864e5;
      const diff = hourIn(first) - hourIn(start);
      start += (diff > 12 ? diff - 24 : diff < -12 ? diff + 24 : diff) * 36e5;
      if (start + dur <= now) start += 7 * 864e5;
    }
    if (start + dur <= now) continue;
    if (!best || start < best.start) best = { title: e.title, start, end: start + dur };
  }
  return best;
}

/** Los días seguidos, contando hoy (al entrar ya cuenta), el récord y cuántos días llevaba sin venir. */
export function streakFrom(daysDesc: string[], today: string) {
  const days = daysDesc[0] === today ? daysDesc : [today, ...daysDesc.filter((d) => d < today)];
  const gap = (i: number) => Math.round((Date.parse(days[i - 1]) - Date.parse(days[i])) / 864e5);
  let current = 1;
  while (current < days.length && gap(current) === 1) current++;
  let best = 0;
  let run = 0;
  for (let i = 0; i < days.length; i++) {
    run = i > 0 && gap(i) === 1 ? run + 1 : 1;
    best = Math.max(best, run);
  }
  return { current, best, away: days.length > 1 ? gap(1) - 1 : 0 };
}

/** Un número estable a partir de un texto: todo el equipo ve el mismo país el mismo día y así lo conquistan juntos. */
function hash(s: string) {
  let h = 2166136261;
  for (const ch of s) h = Math.imul(h ^ ch.codePointAt(0)!, 16777619);
  return h >>> 0;
}

/**
 * El país que más le conviene atacar, siempre uno que de verdad se pueda atacar:
 * primero el que su equipo tiene más cerca; si no hay, uno libre y fácil (el mismo para todo el equipo ese día).
 */
export function pickCountry(team: TeamId, countries: MapCountry[], o: { retos: boolean; wantReto: boolean; firstAttack: boolean; busy: Set<string>; day: string }): HomeCountry | null {
  const ok = countries.filter((c) => !c.capital && c.owner !== team && !o.busy.has(c.id) && (countryOf(c.id)?.g.length ?? 0) > 0 && (!c.owner || (o.retos && !c.shield)));
  const view = (c: MapCountry): HomeCountry => {
    const done = c.owner ? c.max - c.defense : c.progress;
    return { id: c.id, name: countryName(c.id), flag: flag(c.id), owner: c.owner, ownerName: c.owner ? TEAMS[c.owner].name : null, left: Math.max(1, c.max - done), done, max: c.max };
  };
  const free = ok.filter((c) => !c.owner);
  const enemy = ok.filter((c) => c.owner).map(view).sort((a, b) => a.left - b.left || b.done / b.max - a.done / a.max || a.id.localeCompare(b.id));
  // El primer ataque es guiado solo en un país libre
  const pool = (o.firstAttack ? free : ok).map(view);
  if (o.wantReto && enemy.length) return enemy[0];
  const near = pool.filter((c) => c.done > 0).sort((a, b) => a.left - b.left || b.done / b.max - a.done / a.max || a.id.localeCompare(b.id));
  if (near.length) return near[0];
  const easy = free.map(view).sort((a, b) => a.max - b.max || a.id.localeCompare(b.id));
  if (easy.length) {
    const same = easy.filter((c) => c.max === easy[0].max);
    return same[hash(`${team}:${o.day}`) % same.length];
  }
  return o.firstAttack ? null : (enemy[0] ?? null);
}

async function gameFacts(user: User, now: number): Promise<HomeGame> {
  const admin = user.role === "admin";
  const team = admin ? Promise.resolve(null) : teamOf(user.id);
  const [t, path, goal, packs, pass, album, chest, missions, coins, rescue, egg, attacks, done, perDay, defenses, enough, view, quiet, joined] = await Promise.all([
    team,
    pathOf(user),
    admin ? null : nextGoal(user.id),
    unopenedPacks(user.id),
    admin ? 0 : passReady(user.id),
    albumPending(user.id),
    chestReadyAt(user.id),
    dailyState(user.id),
    balanceOf(user.id),
    rescueOffer(user.id),
    eggStateOf(user.id),
    db.prepare("SELECT id, country, status FROM vm_attacks WHERE user_id = ? AND status IN ('jugando', 'esperando')").all(user.id) as Promise<{ id: string; country: string; status: string }[]>,
    attacksToday(user.id),
    attacksPerDay(user.id),
    admin ? [] : myDefenses(user),
    approved(),
    team.then((x) => (x ? mapView(x) : null)),
    team.then((x) => (x ? teamQuietDays(x) : null)),
    db.prepare("SELECT joined_at FROM vm_members WHERE user_id = ?").get(user.id) as Promise<{ joined_at: string } | undefined>,
  ]);
  const opened = new Set(path.filter((s) => s.state === "open").map((s) => s.id));
  const shopOpen = opened.has("tienda");
  const waiting = attacks.filter((a) => a.status === "esperando");
  const playing = attacks.find((a) => a.status === "jugando");
  const firstWeek = !!joined && now - utc(joined.joined_at) < 7 * 864e5;
  const country =
    t && view && enough >= QUESTIONS
      ? pickCountry(t, view.countries, {
          retos: opened.has("retos") && waiting.length < MAX_OPEN_RETOS,
          wantReto: goal?.id === "reto" && goal.state === "ahora",
          firstAttack: goal?.id === "pais" && goal.state === "ahora",
          busy: new Set(waiting.map((a) => a.country)),
          day: schoolDay(now),
        })
      : null;
  return {
    team: t ? { id: t, name: TEAMS[t].name, color: TEAMS[t].color } : null,
    attacksLeft: t ? Math.max(0, perDay - done) : 0,
    country,
    playing: playing ? { id: playing.id, name: countryName(playing.country), flag: flag(playing.country) } : null,
    defenses: defenses
      .map((d) => ({ d, left: d.deadline ? utc(d.deadline) - now : 0 }))
      .filter((x) => x.left > 0)
      .map(({ d, left }) => ({ id: d.id, name: d.countryName, flag: flag(d.country), attacker: d.attacker, hours: Math.floor(left / 36e5), mine: d.defenderId === user.id })),
    goal: goal && (goal.state === "reclamar" || goal.state === "ahora") ? { id: goal.id, emoji: goal.emoji, goal: goal.goal, state: goal.state, href: goal.href, go: goal.go, reward: goal.rewardText, have: goal.have, need: goal.needN } : null,
    shopOpen,
    packs,
    passReady: pass,
    albumCoins: album.coins,
    chestReady: chest === null,
    missions: {
      left: missions.quests.filter((q) => q.done < q.goal).length,
      total: missions.quests.length,
      claimed: missions.claimedXp !== null,
      next: missions.quests.find((q) => q.done < q.goal)?.text ?? null,
    },
    coins,
    // El rescate se paga en la tienda: solo si está abierta y le llega
    rescue: rescue && shopOpen && coins >= RESCUE_PRICE ? { streak: rescue.streak, price: RESCUE_PRICE } : null,
    egg: { stage: egg.stage, days: egg.daysInEgg, hatched: egg.hatchedToday?.rewardText ?? null, fresh: !!egg.fresh },
    // En su primera semana no se le asusta con el desgaste del equipo
    quietDays: firstWeek ? null : quiet,
  };
}

export async function homeOf(user: User, master: boolean): Promise<Home> {
  return buildHome(await homeFacts(user, master));
}

export async function homeFacts(user: User, master: boolean, now = Date.now()): Promise<HomeFacts> {
  const admin = user.role === "admin";
  // Primero, el día de hoy apuntado: la racha, el huevo y el rescate se leen de ahí (la bienvenida nunca se da dos veces)
  if (await touchUser(user.id)) defer(() => welcomeBack(user.id));
  const cat = catalog();
  // Casi todos los cursos están abiertos para todos: solo se pregunta por los que tienen alguna condición
  const locked = cat.then(({ courses }) => Promise.all(courses.map(async (c) => c.access !== "open" && (await courseLocked(user, c)))));
  const [{ courses, by }, locks, doneRows, quizRows, watch, dayRows, evs, news, unread, spoken, certificate, game] = await Promise.all([
    cat,
    locked,
    db.prepare("SELECT lesson_id, completed_at FROM lesson_progress WHERE user_id = ?").all(user.id) as Promise<{ lesson_id: string; completed_at: string }[]>,
    db.prepare("SELECT lesson_id, best_score, total, updated_at FROM quiz_results WHERE user_id = ?").all(user.id) as Promise<{ lesson_id: string; best_score: number; total: number; updated_at: string }[]>,
    db.prepare("SELECT course_id FROM watchlist WHERE user_id = ?").all(user.id) as Promise<{ course_id: string }[]>,
    db.prepare("SELECT day FROM user_days WHERE user_id = ? ORDER BY day DESC LIMIT 400").all(user.id) as Promise<{ day: string }[]>,
    events(),
    lastNews(),
    db
      .prepare(
        `SELECT n.post_id, n.kind, u.name, COUNT(*) OVER () AS n FROM notifications n JOIN users u ON u.id = n.actor_id
         WHERE n.user_id = ? AND n.read_at IS NULL AND n.created_at >= datetime('now', '-7 days') ORDER BY n.created_at DESC LIMIT 1`,
      )
      .get(user.id) as Promise<{ post_id: string; kind: string; name: string; n: number } | undefined>,
    db.prepare("SELECT (EXISTS (SELECT 1 FROM posts WHERE user_id = ?1) OR EXISTS (SELECT 1 FROM comments WHERE user_id = ?1))::int AS yes").get(user.id) as Promise<{ yes: number }>,
    db
      .prepare(
        `SELECT u.id, k.course_id, c.title, u.earned_at FROM user_cards u JOIN cards k ON k.id = u.card_id JOIN courses c ON c.id = k.course_id
         WHERE u.user_id = ? AND u.earned_at IS NOT NULL ORDER BY u.earned_at DESC LIMIT 1`,
      )
      .get(user.id) as Promise<{ id: string; course_id: string; title: string; earned_at: string } | undefined>,
    // Si algo del juego fallara, el Inicio sale igual con sus cursos
    master
      ? null
      : gameFacts(user, now).catch((e) => {
          console.error("[inicio] juego", e);
          return null;
        }),
  ]);
  const title = (id: string, t: string) => (master ? masterCourseTitle(id) : undefined) ?? formalTitle(t);
  const list: HomeCourse[] = courses.map((c, i) => ({
    id: c.id,
    title: title(c.id, c.title),
    shelf: c.shelf?.trim() || "Biblioteca",
    cover: c.cover,
    position: c.position,
    created: c.created_at,
    locked: locks[i],
    after: c.access === "after" ? c.after_course : null,
    lessons: (by.get(c.id) ?? []).map((l) => ({ id: l.id, title: (master ? masterLessonTitle(l.id) : undefined) ?? formalTitle(l.title), key: l.key, quiz: !!l.quiz })),
  }));
  const streak = streakFrom(dayRows.map((r) => r.day), schoolDay(now));
  return {
    now,
    mode: master ? "master" : "aventura",
    admin,
    name: user.name,
    courses: list,
    done: new Map(doneRows.map((r) => [r.lesson_id, r.completed_at])),
    quiz: new Map(quizRows.map((r) => [r.lesson_id, { best: r.best_score, total: r.total, at: r.updated_at }])),
    watch: new Set(watch.map((w) => w.course_id)),
    streak: streak.current,
    bestStreak: streak.best,
    daysAway: streak.away,
    event: nextEvent(evs, now),
    news: news.id && !admin ? { id: news.id, title: news.title, at: utc(news.created_at) } : null,
    unread: unread ? { n: Number(unread.n), postId: unread.post_id, from: unread.name, kind: unread.kind } : null,
    hasSpoken: !!spoken.yes,
    hasPhoto: !!user.avatar,
    certificate: certificate ? { id: certificate.id, title: title(certificate.course_id, certificate.title), at: utc(certificate.earned_at) } : null,
    game,
  };
}
