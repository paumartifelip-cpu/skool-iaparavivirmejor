import "server-only";
import { listEvents, type EventRow, type PostRow } from "@/lib/community/social";
import { nextClassPreview } from "@/lib/community/next-class";
import { cached } from "@/lib/core/memo";
import { formatDate } from "@/lib/core/site";
import { getCourseTree, listCourses, type CourseCard } from "@/lib/courses/queries";
import { nextMondayClass } from "@/lib/courses/monday-class";
import { db } from "@/lib/core/db";
import { hash } from "@/lib/game/mapa-inventado";
import { shopCatalog, type ShopChar } from "@/lib/game/vm-cards";
import { ABILITIES, abilityText, EXCLUSIVE_IDS, GAME_CHAR, priceOf, rankFor, rankName, rankXp, SQUAD_SLOTS, type TeamId } from "@/lib/game/vm-rules";
import type { Home } from "@/lib/home/home-rules";
import { getAlbum } from "@/lib/rewards/cards";
import { levelName } from "@/lib/rewards/levels";
import type { MemberView } from "@/components/members/MemberList";
import type { CardView, SlotView } from "@/components/vm/VmCards";

/**
 * Los datos de la muestra «La escuela por dentro» (/mirar). La página es pública: lo de la escuela (nombres de cursos y lecciones,
 * portadas, cromos, personajes) es de verdad; las personas, los mensajes y el progreso son INVENTADOS. Nunca salen de aquí alumnos,
 * publicaciones, enlaces de clases, vídeos ni textos de lecciones.
 */

/** No existe en la base de datos: con él, las consultas de siempre salen como las de alguien que acaba de llegar. */
const NADIE = "muestra";
const RATO = 300_000;
/** Hace unas horas, como lo guarda la base de datos. */
const hace = (hours: number) => new Date(Date.now() - hours * 36e5).toISOString().slice(0, 19).replace("T", " ");

export const LUCIA = { id: "lucia", name: "Lucía", team: "azul" as TeamId, streak: 23, coins: 845, xp: 5200 };

/** Cuánto lleva hecho de cada curso (por orden): tres terminados y uno a medias. */
const PARTE = [1, 1, 0.6, 1];

export const cursos = () =>
  cached("mirar:cursos", RATO, async () => {
    const all = (await listCourses(NADIE, false)).filter((c) => c.access !== "private");
    return all.map((c, i): CourseCard & { locked: boolean } => ({ ...c, done: Math.floor(c.total * (PARTE[i] ?? 0)), access: "muestra", after_course: null, after_title: null, premiere_at: null, locked: true }));
  }, ["courses", "lessons", "cards"]);

/** Los títulos de los bloques y lecciones de un curso publicado (sin vídeos ni textos). */
export const bloques = (id: string) =>
  cached(`mirar:bloques:${id}`, RATO, async () => {
    if (!(await cursos()).some((c) => c.id === id)) return [];
    return (await getCourseTree(id, false)).map((m) => ({ title: m.title, lessons: m.lessons.length, titles: m.lessons.map((l) => l.title) }));
  }, ["courses", "lessons", "modules"]);

export async function inicio(): Promise<Home> {
  const c = (await cursos()).find((x) => x.done > 0 && x.done < x.total) ?? (await cursos())[0];
  const signal = (kind: string, group: string, title: string, go: string, href: string, color: string) => ({ kind, group, score: 50, emoji: "", eyebrow: "", title, text: "", go, href, color });
  return {
    hello: "",
    line: "",
    hero: { kind: "curso", eyebrow: "Empieza por aquí", title: c?.title ?? "Tu primer curso", text: "", note: null, go: "Empezar", href: "/classroom", cover: c?.cover ?? null, emoji: "", progress: c ? { done: c.done, total: c.total } : null },
    signals: [
      signal("cofre", "premio", "Tu cofre gratis está listo", "Abrir", "/juego/objetivos", "#b7791f"),
      signal("ataque", "pais", "Te quedan 2 ataques hoy", "Jugar", "/juego", "#0a72ef"),
      signal("clase", "clase", "La próxima clase en directo", "Ver", "/calendar", "#e8590c"),
      signal("sobres", "premio", "Tienes un sobre por abrir", "Ver", "/album", "#0a72ef"),
    ],
    courses: [],
  };
}

/** Los personajes del juego: 14 de Lucía, elegidos siempre igual, y los demás por conseguir. */
export const personajes = () =>
  cached("mirar:personajes", RATO, async () => {
    const all = ((await db.prepare("SELECT id, name, image FROM cards WHERE active = 1 AND course_id IS NULL ORDER BY position").all()) as { id: string; name: string; image: string | null }[]).filter((c) => GAME_CHAR[c.id]);
    const mine = new Set([...all].filter((c) => !EXCLUSIVE_IDS.has(c.id)).sort((a, b) => hash(a.id) - hash(b.id)).slice(0, 14).map((c) => c.id));
    const cards = all.map((c): CardView => {
      const g = GAME_CHAR[c.id];
      return { ...c, tier: g.tier, have: mine.has(c.id), exclusive: EXCLUSIVE_IDS.has(c.id), ability: ABILITIES[g.ability].name, kind: ABILITIES[g.ability].kind, text: abilityText(g.ability, g.value), worth: priceOf(g) * 100 + g.value, beatenBy: null };
    });
    const slots: SlotView[] = SQUAD_SLOTS.map((s, i) => ({ ...s, open: i < 4 }));
    // Su equipo: los mejores, sin repetir habilidad
    const squad: CardView[] = [];
    for (const c of cards.filter((x) => x.have).sort((a, b) => (b.worth ?? 0) - (a.worth ?? 0))) if (squad.length < 4 && !squad.some((x) => x.ability === c.ability)) squad.push(c);
    return { cards, slots, activeIds: squad.map((c) => c.id) };
  }, ["cards"]);

export async function tienda(): Promise<ShopChar[]> {
  const [chars, { cards }] = await Promise.all([cached("mirar:tienda", RATO, () => shopCatalog(NADIE), ["cards"]), personajes()]);
  const mine = new Set(cards.filter((c) => c.have).map((c) => c.id));
  return chars.map((c) => ({ ...c, state: mine.has(c.id) && !c.deal ? "tienes" : "libre" }));
}

/** El álbum: tiene los cromos de los cursos que ha terminado. */
export async function album() {
  const [cards, cs] = await Promise.all([cached("mirar:album", RATO, () => getAlbum(NADIE), ["cards", "courses", "lessons"]), cursos()]);
  const done = new Map(cs.map((c) => [c.id, c.done]));
  return cards.map(({ unlocked_at: _u, earned_at: _e, holo_at: _h, ...c }) => {
    void [_u, _e, _h];
    const n = (c.course_id && done.get(c.course_id)) || 0;
    const mine = c.total > 0 && n >= c.total;
    return { ...c, done: n, earned: mine, holo_at: undefined, unlocked_id: mine ? "muestra" : null, unlocked_date: mine ? formatDate(hace(20 * 24)) : null, level: mine ? 1 : null, copies: mine ? 1 : null };
  });
}

/** Las clases del calendario, sin enlaces, descripciones ni temas. */
export async function clases(): Promise<EventRow[]> {
  const all = (await cached("mirar:clases", 60_000, listEvents, ["events"])).map((e) => ({ ...e, link: null, description: "", topic: null }));
  if (nextClassPreview(all, "Europe/Madrid")) return all;
  // Sin ninguna clase puesta todavía, una de ejemplo (y lo dice) el lunes que viene
  return [...all, { id: "ejemplo", title: "Clase en directo (ejemplo)", description: "", starts_at: nextMondayClass().toISOString(), duration_min: 60, link: null, cover: null, recurrence: "none", topic: null }];
}

/** Gente inventada (sin foto, para que no parezca nadie de verdad). */
const GENTE: [string, number, string, string][] = [
  ["Lucía", 4, "Aprendiendo IA a mi ritmo", "Zaragoza"],
  ["Ramón", 6, "Jubilado y curioso", "Bilbao"],
  ["Nuria", 5, "Tengo una floristería", "Tarragona"],
  ["Andrés", 3, "Profesor de instituto", "Bogotá"],
  ["Teresa", 7, "Me encanta viajar", "Sevilla"],
  ["Joaquín", 2, "Acabo de llegar", "Murcia"],
  ["Marina", 5, "Fotógrafa", "Vigo"],
  ["Ernesto", 4, "Cocinero", "Ciudad de México"],
  ["Pilar", 3, "Abuela de cuatro nietos", "Salamanca"],
  ["Óscar", 6, "Llevo una casa rural", "Huesca"],
  ["Beatriz", 2, "Escribo cuentos", "Valencia"],
  ["Julián", 4, "Electricista", "Rosario"],
];
export const miembros = (): MemberView[] =>
  GENTE.map(([name, level, bio, location], i) => ({ id: i ? `gente-${i}` : LUCIA.id, name, email: null, role: "member", avatar: null, bio, location, level, levelName: levelName(level), frame: null, online: i % 4 === 1, joined: formatDate(hace((30 + i * 11) * 24)), seen: i % 4 === 1 ? "ahora" : `hace ${i + 1} h` }));

const POSTS: [string, string, string, number, number, number][] = [
  // quién, título, texto, horas que hace, me gusta, comentarios
  ["Nuria", "Mi primer cartel hecho con IA", "He seguido la lección paso a paso y me ha salido un cartel para la floristería. ¿Qué cambiaríais?", 2, 14, 6],
  ["Ramón", "¡Hemos conquistado Portugal!", "Equipo Azul, faltaba una sola partida. ¿Quién se apunta mañana a por el siguiente país?", 5, 21, 9],
  ["Pilar", "Duda con el dictado por voz", "¿Cómo hago para hablarle en vez de escribir? No encuentro el micrófono en el móvil.", 9, 8, 11],
  ["Andrés", "Un truco que me ha servido", "Le pido que me haga preguntas antes de responder. Las respuestas salen mucho más a mi medida.", 26, 32, 7],
  ["Marina", "Me falta un cromo para la página", "Este fin de semana termino el curso y lo consigo. ¿Cuál es vuestro favorito?", 31, 11, 4],
  ["Joaquín", "Hola a todos, soy nuevo", "Acabo de entrar y voy por el primer curso. ¡Encantado de estar aquí!", 50, 40, 18],
];
export const publicaciones = (): PostRow[] =>
  POSTS.map(([who, title, text, hours, likes, comments], i) => {
    return { id: `muestra-${i}`, title, body: `<p>${text}</p>`, pinned: 0, created_at: hace(hours), updated_at: null, category_id: null, category_name: null, category_emoji: null, user_id: `gente-${i}`, user_name: who, user_avatar: null, user_points: rankXp((GENTE.find((g) => g[0] === who)?.[1] ?? 2) - 1), user_color: null, user_badge: null, user_frame: null, likes, liked: 0, comments, last_comment_at: null };
  });

export function objetivos() {
  const r = rankFor(LUCIA.xp);
  const [from, to] = [rankXp(r), rankXp(r + 1)];
  return {
    admin: false,
    goals: { length: 12 },
    doneCount: 9,
    next: { text: "Tu cofre gratis está listo. Ábrelo y gana monedas.", href: "/juego/objetivos/cofre", go: "Abrir el cofre" },
    hoyClosed: null,
    missionsDone: 2,
    daily: { quests: { length: 3 }, claimedXp: null, complete: false },
    chest: null,
    chestReady: true,
    streak: { current: LUCIA.streak, best: 31 },
    canRescue: false,
    logrosClosed: null,
    earned: { size: 11 },
    achievementsTotal: 30,
    rank: { label: rankName(r).label, pct: ((LUCIA.xp - from) / (to - from)) * 100, top: false, left: to - LUCIA.xp },
  };
}
