import { isAppsShelf } from "@/lib/courses/apps";
import { phaseOf, shelfRank } from "@/lib/courses/phases";
import { formalTitle } from "@/lib/core/text";
import { QUIZ_PASS } from "@/lib/rewards/earn-rules";

/**
 * El Inicio: qué le sale a cada alumno al entrar. Aquí solo se decide (sin base de datos ni pantalla), así que se puede
 * probar con alumnos inventados; los datos los junta home-data.ts y lo pinta app/(main)/inicio.
 *
 * Tres partes:
 * 1. Lo principal (`hero`): casi siempre aprender (seguir la lección a medias, el curso siguiente, la primera lección).
 *    Solo se le adelanta lo que no puede esperar: una clase a punto de empezar o un país que se pierde en unas horas.
 * 2. Tus señales (`signals`): como mucho 3, una por tema (un premio, un país, la racha y el huevo, una clase…), las que más le
 *    importan hoy. Cada candidata lleva su importancia (`score`).
 * 3. Tus cursos (`courses`): otro que tiene a medias, el que sigue, lo que guardó en su lista…
 */

export type HomeLesson = { id: string; title: string; key: string; quiz: boolean };
export type HomeCourse = {
  id: string;
  title: string;
  shelf: string;
  cover: string | null;
  position: number;
  created: string;
  /** Cerrado para este alumno (nivel, fecha, tras otro curso…) */
  locked: boolean;
  after: string | null;
  lessons: HomeLesson[];
};

export type HomeCountry = { id: string; name: string; flag: string; owner: string | null; ownerName: string | null; left: number; done: number; max: number };

/** Lo del juego (solo en Aventura). */
export type HomeGame = {
  team: { id: string; name: string; color: string } | null;
  attacksLeft: number;
  /** El mejor país para su equipo ahora (ya filtrado: se puede atacar de verdad) */
  country: HomeCountry | null;
  playing: { id: string; name: string; flag: string } | null;
  defenses: { id: string; name: string; flag: string; attacker: string | null; hours: number; mine: boolean }[];
  goal: { id: string; emoji: string; goal: string; state: "reclamar" | "ahora"; href: string; go: string; reward: string; have: number; need: number } | null;
  shopOpen: boolean;
  packs: number;
  passReady: number;
  albumCoins: number;
  chestReady: boolean;
  missions: { open: boolean; left: number; total: number; claimed: boolean; next: string | null };
  coins: number;
  rescue: { streak: number; price: number } | null;
  egg: { stage: number; days: number; hatched: string | null; fresh: boolean };
  quietDays: number | null;
};

export type HomeFacts = {
  now: number;
  /** Su zona horaria (si se sabe): «hoy hay clase» es según su día, como en el Calendario */
  tz?: string | null;
  mode: "aventura" | "master";
  admin: boolean;
  name: string;
  courses: HomeCourse[];
  /** Lección hecha → cuándo («AAAA-MM-DD HH:MM:SS») */
  done: Map<string, string>;
  /** Mejor nota de los tests que ha intentado */
  quiz: Map<string, { best: number; total: number; at: string }>;
  watch: Set<string>;
  /** Días seguidos (hoy incluido) y días que llevaba sin entrar antes de hoy */
  streak: number;
  bestStreak: number;
  daysAway: number;
  event: { title: string; start: number; end: number } | null;
  news: { id: string; title: string; at: number } | null;
  unread: { n: number; postId: string; from: string; kind: string } | null;
  hasSpoken: boolean;
  hasPhoto: boolean;
  certificate: { id: string; title: string; at: number } | null;
  game: HomeGame | null;
};

export type HomeHero = {
  kind: string;
  eyebrow: string;
  title: string;
  text: string;
  note: string | null;
  go: string;
  href: string;
  cover: string | null;
  emoji: string;
  progress: { done: number; total: number } | null;
};
export type HomeSignal = {
  kind: string;
  group: string;
  score: number;
  emoji: string;
  /** Foto en vez del emoji (el huevo) */
  image?: string;
  eyebrow: string;
  title: string;
  text: string;
  go: string;
  href: string;
  color: string;
  progress?: number;
};
export type HomeTile = { id: string; label: string; title: string; text: string; href: string; cover: string | null; pct: number };
export type Home = { hello: string; line: string; hero: HomeHero; signals: HomeSignal[]; courses: HomeTile[] };

const DAY = 864e5;
const COLOR = { rojo: "#e5342b", naranja: "#e8590c", azul: "#0a72ef", verde: "#0f8a4b", morado: "#7c3aed", oro: "#b7791f", rosa: "#c2255c", gris: "#424a5c" };

export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const at = (s: string) => Date.parse(s.replace(" ", "T") + (s.endsWith("Z") ? "" : "Z"));
/** Día del calendario del alumno (o el de España si no se sabe), para decir «hoy» o «mañana» sin equivocarse por la hora. */
const dayIn = (tz: string | null | undefined) => (t: number) => new Intl.DateTimeFormat("en-CA", { timeZone: tz || "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit" }).format(t);
const lower = (s: string) => s.charAt(0).toLocaleLowerCase("es") + s.slice(1);
/** Un título, sin pasarse de largo. */
const short = (s: string, max = 70) => (s.length > max ? s.slice(0, max).replace(/[\uD800-\uDBFF]$/, "").replace(/[\s,.:;–—-]+\S*$/, "") + "…" : s);

type Status = { c: HomeCourse; total: number; done: number; last: number; finished: boolean; started: boolean };

/**
 * Cómo va cada curso. Algunas lecciones están en dos cursos y se completan a la vez en los dos, así que cada lección hecha se
 * apunta a uno solo: al curso que seguro que está haciendo (tiene hecha otra lección que solo está ahí) si en él le tocaba; si no
 * se sabe, al que lleva más avanzado. Un curso está empezado si le toca alguna, o si ha intentado uno de sus tests.
 */
export function courseStatus(courses: HomeCourse[], done: Map<string, string>, quiz: HomeFacts["quiz"] = new Map()): Status[] {
  const homes = new Map<string, number>();
  for (const c of courses) for (const k of new Set(c.lessons.map((l) => l.key))) homes.set(k, (homes.get(k) ?? 0) + 1);
  const list = courses.map((c) => {
    const mine = c.lessons.filter((l) => done.has(l.id));
    const stop = c.lessons.findIndex((l) => !done.has(l.id));
    return {
      c,
      mine,
      ratio: mine.length / Math.max(1, c.lessons.length),
      sure: mine.some((l) => homes.get(l.key) === 1),
      upTo: new Set((stop < 0 ? c.lessons : c.lessons.slice(0, stop)).map((l) => l.key)),
      tried: c.lessons.filter((l) => !done.has(l.id) && quiz.has(l.id)).map((l) => at(quiz.get(l.id)!.at)),
    };
  });
  const owner = new Map<string, (typeof list)[number]>();
  const rank = (s: (typeof list)[number], key: string) => (s.sure && s.upTo.has(key) ? 2 : 0) + s.ratio;
  for (const s of list)
    for (const l of s.mine) {
      const o = owner.get(l.key);
      if (!o || rank(s, l.key) > rank(o, l.key)) owner.set(l.key, s);
    }
  return list.map((s) => {
    const total = s.c.lessons.length;
    return {
      c: s.c,
      total,
      done: s.mine.length,
      last: Math.max(0, ...s.mine.map((l) => at(done.get(l.id)!)), ...s.tried),
      finished: total > 0 && s.mine.length >= total,
      started: s.tried.length > 0 || s.mine.some((l) => owner.get(l.key) === s),
    };
  });
}

/** Los cursos en el orden de la escuela (fases y apartados), sin las Apps ni los vacíos. */
export const inOrder = (courses: HomeCourse[]) =>
  courses.filter((c) => c.lessons.length > 0 && !isAppsShelf(c.shelf)).sort((a, b) => shelfRank(a.shelf) - shelfRank(b.shelf) || a.position - b.position);

/** El curso que toca después de `after`: el siguiente de su mismo apartado y, si ya no quedan, el primero pendiente de la escuela. */
function nextCourse(order: Status[], after: Status | null, skip: Set<string>): Status | null {
  const free = (s: Status) => !s.finished && !s.started && !skip.has(s.c.id) && (!s.c.locked || (!!after && s.c.after === after.c.id));
  if (after && phaseOf(after.c.shelf).key !== "aparte") {
    const i = order.indexOf(after);
    const same = order.find((s, k) => k > i && s.c.shelf === after.c.shelf && free(s));
    if (same) return same;
  }
  // Con un curso ya empezado, el de bienvenida no es «el que sigue»: queda para el final
  const main = order.filter((s) => free(s) && phaseOf(s.c.shelf).key !== "aparte");
  return (after ? main.find((s) => phaseOf(s.c.shelf).key !== "bienvenida") : null) ?? main[0] ?? order.find(free) ?? null;
}

const lessonHref = (c: HomeCourse, l: HomeLesson) => `/classroom/${c.id}?md=${l.id}`;

export function buildHome(f: HomeFacts): Home {
  const game = f.mode === "aventura" ? f.game : null;
  const first = short(f.name.trim().split(/\s+/)[0], 24);
  const order = courseStatus(inOrder(f.courses), f.done, f.quiz);
  const open = order.filter((s) => !s.c.locked);
  // Cada lección una vez, aunque esté en dos cursos
  const totalDone = new Set(order.flatMap((s) => s.c.lessons.filter((l) => f.done.has(l.id)).map((l) => l.key))).size;
  const going = open.filter((s) => s.started && !s.finished).sort((a, b) => b.last - a.last || b.done / b.total - a.done / a.total);
  const finished = order.filter((s) => s.finished && s.started).sort((a, b) => b.last - a.last);
  const current = going[0] ?? null;
  const lastDone = finished[0] ?? null;

  // ---------- 1. Aprender ----------
  /** El curso que sale arriba del todo */
  let heroId = "";
  let learn: HomeHero | null = null;
  const pending = (st: Status) => st.c.lessons.find((l) => !f.done.has(l.id)) ?? st.c.lessons[0];
  const startOf = (s: Status, eyebrow: string, text: string, go: string): HomeHero => ({
    kind: "empezar",
    eyebrow,
    title: s.c.title,
    text,
    note: null,
    go,
    href: lessonHref(s.c, pending(s)),
    cover: s.c.cover,
    emoji: "📘",
    progress: { done: s.done, total: s.total },
  });
  // Si lo último que hizo fue terminar un curso y el que dejó a medias es de hace mucho, toca empezar el siguiente
  const justFinished = lastDone && (!current || (lastDone.last > current.last && f.now - current.last > 21 * DAY));
  if (current && !justFinished) {
    const c = current.c;
    const next = pending(current);
    const left = current.total - current.done;
    const tried = next.quiz ? f.quiz.get(next.id) : undefined;
    const q = tried && tried.best / tried.total < QUIZ_PASS - 1e-9 ? tried : undefined;
    const ago = Math.floor((f.now - current.last) / DAY);
    learn = {
      kind: left === 1 ? "ultima" : q ? "test" : "seguir",
      eyebrow: left === 1 ? "¡Solo te queda una lección!" : q ? "Te falta aprobar el test" : "Sigue donde lo dejaste",
      title: c.title,
      text: q
        ? `«${short(next.title)}»: tu mejor nota es ${q.best} de ${q.total}. Dale un repaso y repítelo.`
        : left === 1
          ? `Haz «${short(next.title)}» y terminas el curso${game ? ". Te llevas su cromo para el álbum" : ""}.`
          : `${ago >= 7 ? `Hace ${ago} días que no lo abres. ` : ""}Ahora toca: «${short(next.title)}».`,
      note: null,
      go: q ? "Repetir el test" : left === 1 ? "Hacer la última" : "Continuar",
      href: lessonHref(c, next),
      cover: c.cover,
      emoji: "📘",
      progress: { done: current.done, total: current.total },
    };
    heroId = c.id;
  } else if (lastDone) {
    const n = nextCourse(open, lastDone, new Set());
    if (n) {
      learn = startOf(n, `✓ Terminaste «${short(lastDone.c.title, 40)}». El que sigue:`, `${plural(n.total, "lección", "lecciones")}. Empieza por «${short(pending(n).title)}».`, "Empezar el curso");
      heroId = n.c.id;
    } else if (current) {
      // Ya no queda ninguno sin empezar: el que dejó a medias
      learn = { ...startOf(current, "Retoma el que dejaste a medias", `Ahora toca: «${short(pending(current).title)}».`, "Continuar"), kind: "seguir" };
      heroId = current.c.id;
    }
  } else {
    const n = nextCourse(open, null, new Set());
    if (n) {
      learn = startOf(n, "Empieza por aquí", `Tu primera lección: «${short(pending(n).title)}». Son lecciones cortas, a tu ritmo.`, "Ver mi primera lección");
      learn.kind = "primera";
      heroId = n.c.id;
    }
  }
  // Los Primeros pasos que se hacen aprendiendo no son otra tarea: es la misma lección, con premio
  const goal = game?.goal ?? null;
  const learnGoal = goal && goal.state === "ahora" && (goal.id === "primera" || goal.id === "lecciones" || goal.id === "curso");
  if (learn && goal && learnGoal) {
    const n = goal.need - goal.have;
    if (goal.id === "curso") learn.note = `Cuando termines tu primer curso: ${goal.reward}`;
    else learn.note = `${n === 1 ? "Al completarla" : `Con ${n} lecciones más`}: ${goal.reward}`;
  }

  if (learn && !learn.note && game?.quietDays != null && game.quietDays >= 2)
    learn.note = game.quietDays >= 3 ? "Tu equipo pierde defensa cada noche: con una lección lo paras" : "Si hoy nadie de tu equipo estudia, vuestros países pierden defensa";

  // ---------- 2. Señales ----------
  const s: HomeSignal[] = [];
  const add = (x: HomeSignal) => s.push(x);

  if (f.event) {
    const dayOf = dayIn(f.tz);
    const mins = Math.round((f.event.start - f.now) / 6e4);
    const live = f.now >= f.event.start;
    const sameDay = dayOf(f.event.start) === dayOf(f.now);
    const tomorrow = dayOf(f.event.start) === dayOf(f.now + DAY);
    const days = Math.max(1, Math.round((Date.parse(dayOf(f.event.start)) - Date.parse(dayOf(f.now))) / DAY));
    if (live || days <= 7 || sameDay)
      add({
        kind: live ? "directo" : "clase",
        group: "clase",
        score: live || mins <= 60 ? 99 : sameDay ? 84 : tomorrow ? 73 : 50,
        emoji: live ? "🔴" : "📅",
        eyebrow: live ? "En directo ahora" : "Clase en directo",
        title: live ? "La clase ya ha empezado" : mins <= 60 ? `Empieza en ${plural(Math.max(1, mins), "minuto", "minutos")}` : sameDay ? "Hoy hay clase" : tomorrow ? "Mañana hay clase" : `Faltan ${days} días`,
        text: short(f.event.title, 60),
        go: live ? "Entrar en la clase" : "Ver la hora",
        href: "/calendar",
        color: live ? COLOR.rojo : COLOR.morado,
      });
  }

  if (game) {
    // Antes de su primer ataque aún no sabe jugar: no se le pide salvar a nadie
    const d = game.defenses.find((x) => x.mine) ?? (goal?.id === "pais" ? undefined : game.defenses[0]);
    if (d)
      add({
        kind: d.mine ? "defensa" : "rescate-pais",
        group: "pais",
        score: d.mine ? 100 : 87,
        emoji: d.flag,
        eyebrow: d.mine ? "Te están atacando" : "Tu equipo te necesita",
        title: `Defiende ${d.name}`,
        text: `${d.attacker ?? "Otro equipo"} quiere quitároslo. ${d.hours < 1 ? "Queda menos de 1 hora." : d.hours === 1 ? "Queda 1 hora." : `Quedan ${d.hours} horas.`}`,
        go: "Defender",
        href: `/juego/defender/${d.id}`,
        color: COLOR.rojo,
      });
    if (game.playing)
      add({ kind: "a-medias", group: "pais", score: 95, emoji: game.playing.flag, eyebrow: "Partida a medias", title: `Termina en ${game.playing.name}`, text: "Dejaste un ataque sin acabar. Sigue por donde ibas.", go: "Seguir jugando", href: `/juego/ataque/${game.playing.id}`, color: COLOR.azul });
    if (goal?.state === "reclamar")
      add({ kind: "premio-paso", group: "premio", score: 90, emoji: "🎁", eyebrow: "Premio listo", title: "Recoge tu premio", text: `Por «${lower(goal.goal)}»: ${goal.reward}.`, go: "Recogerlo", href: "/juego/objetivos/pasos", color: COLOR.verde });
    if (game.rescue)
      add({ kind: "rescate-racha", group: "racha", score: 88, emoji: "🔥", eyebrow: "Casi la pierdes", title: `Salva tu racha de ${game.rescue.streak} días`, text: `Te saltaste un día. Se recupera con ${game.rescue.price} monedas y tú tienes ${game.coins}.`, go: "Salvar mi racha", href: "/juego/objetivos/racha", color: COLOR.naranja });
    if (game.packs > 0 && game.shopOpen)
      add({ kind: "sobres", group: "premio", score: 80, emoji: "🎁", eyebrow: "Sin abrir", title: game.packs === 1 ? "Tienes un sobre" : `Tienes ${game.packs} sobres`, text: game.packs === 1 ? "Dentro hay un personaje para tu equipo." : "Dentro de cada uno hay un personaje.", go: game.packs === 1 ? "Abrirlo" : "Abrirlos", href: "/juego/tienda", color: COLOR.morado });
    if (game.missions.open && game.missions.left === 0 && !game.missions.claimed)
      add({ kind: "cofre-misiones", group: "premio", score: 78, emoji: "🧰", eyebrow: "Misiones de hoy: hechas", title: "Abre tu cofre sorpresa", text: "Has hecho las misiones de hoy. Te has ganado el cofre.", go: "Abrirlo", href: "/juego/objetivos/misiones", color: COLOR.verde });
    if (game.passReady > 0)
      add({ kind: "pasaporte", group: "premio", score: 76, emoji: "🛂", eyebrow: "Has subido de nivel", title: game.passReady === 1 ? "Tienes un premio de nivel" : `Tienes ${game.passReady} premios de nivel`, text: game.passReady === 1 ? "Te espera en tu pasaporte." : "Te esperan en tu pasaporte.", go: game.passReady === 1 ? "Recogerlo" : "Recogerlos", href: "/juego/pasaporte", color: COLOR.oro });
    if (game.albumCoins > 0)
      add({ kind: "album", group: "premio", score: 60, emoji: "🃏", eyebrow: "Tu álbum", title: `${plural(game.albumCoins, "moneda", "monedas")} para ti`, text: "Las han ganado los cromos de los cursos que terminaste.", go: "Recogerlas", href: "/album", color: COLOR.oro });
    if (game.chestReady && game.shopOpen)
      add({ kind: "cofre", group: "premio", score: 58, emoji: "🎁", eyebrow: "Gratis", title: "Tu cofre está listo", text: "Monedas, un ataque extra o, con suerte, un sobre.", go: "Abrir el cofre", href: "/juego/objetivos/cofre", color: COLOR.oro });

    // El país
    if (!game.team && !f.admin)
      add({ kind: "equipo", group: "pais", score: 72, emoji: "🌍", eyebrow: "El juego", title: "Descubre tu equipo", text: "Cuatro equipos se reparten el mundo respondiendo preguntas de los cursos.", go: "Entrar en el juego", href: "/juego", color: COLOR.azul });
    else if (game.team && game.country && game.attacksLeft > 0 && !game.playing) {
      const c = game.country;
      const firstOne = goal?.id === "pais" && goal.state === "ahora";
      const reto = goal?.id === "reto" && goal.state === "ahora" && !!c.owner;
      const prize = (firstOne || reto) && goal ? ` Premio: ${goal.reward}.` : "";
      add({
        kind: firstOne ? "primer-ataque" : c.left === 1 && c.done > 0 ? "a-punto" : c.owner ? "reto" : "conquistar",
        group: "pais",
        score: firstOne ? 74 : c.left === 1 && c.done > 0 ? 82 : reto ? 71 : c.done > 0 ? 68 : 55,
        emoji: c.flag,
        eyebrow: firstOne ? "Tu primer ataque" : c.done > 0 && c.left === 1 ? "¡A punto de ser vuestro!" : `Equipo ${game.team.name}`,
        title: c.owner ? `Quítale ${c.name} al equipo ${c.ownerName}` : `Conquista ${c.name}`,
        text: firstOne
          ? `Responde 3 preguntas: este lo ganas seguro.${prize}`
          : `${c.done > 0 ? (c.left === 1 ? "A tu equipo le falta" : "A tu equipo le faltan") : "Se consigue con"} ${plural(c.left, "victoria", "victorias")}. Te ${game.attacksLeft === 1 ? "queda" : "quedan"} ${plural(game.attacksLeft, "ataque", "ataques")} hoy.${prize}`,
        go: c.owner ? "Retar" : "Atacar",
        href: `/juego?pais=${c.id}`,
        color: game.team.color,
        progress: c.done > 0 ? (c.done / c.max) * 100 : undefined,
      });
    }
    if (goal?.state === "ahora" && goal.id === "partidas")
      add({ kind: "paso", group: "paso", score: 54, emoji: goal.emoji, eyebrow: "Primeros pasos", title: goal.goal, text: `Llevas ${goal.have} de ${goal.need}. Premio: ${goal.reward}.`, go: "Jugar", href: goal.href, color: COLOR.azul, progress: (goal.have / goal.need) * 100 });
    if (goal?.state === "ahora" && goal.id === "nivel")
      add({ kind: "paso", group: "paso", score: 47, emoji: goal.emoji, eyebrow: "Último de los Primeros pasos", title: goal.goal, text: `Premio: ${goal.reward}.`, go: "Ver cómo", href: "/juego/objetivos/pasos", color: COLOR.oro });

    // La racha y el huevo
    const img = `/seed/egg/stage-${game.egg.stage}.jpg`;
    const days = plural(f.streak, "día", "días");
    if (game.egg.hatched)
      add({ kind: "huevo-abierto", group: "racha", score: 86, emoji: "🥚", image: img, eyebrow: `Racha de ${days}`, title: "¡Tu huevo se ha abierto!", text: `Dentro había ${game.egg.hatched}.`, go: game.shopOpen ? "Abrir mi premio" : "Verlo", href: game.shopOpen ? "/juego/tienda" : "/juego/objetivos/racha", color: COLOR.naranja });
    else if (f.streak <= 1)
      add({ kind: "racha-nueva", group: "racha", score: f.bestStreak >= 5 ? 49 : 46, emoji: "🥚", image: img, eyebrow: f.bestStreak >= 5 ? `Tu récord: ${f.bestStreak} días` : "Racha y huevo", title: "Hoy empieza tu racha", text: "Vuelve mañana y tu huevo misterioso empezará a crecer.", go: "Ver mi huevo", href: "/juego/objetivos/racha", color: COLOR.naranja });
    else
      add({
        kind: game.egg.stage >= 6 ? "huevo-casi" : "racha",
        group: "racha",
        score: game.egg.stage >= 6 ? 70 : 52 + Math.min(5, Math.floor(f.streak / 3)),
        emoji: "🥚",
        image: img,
        eyebrow: f.streak > 2 && f.streak >= f.bestStreak ? "¡Tu mejor racha!" : "Tu racha",
        title: `${days} seguidos`,
        text: game.egg.fresh ? "Ya tienes un huevo nuevo. Vuelve mañana y empezará a crecer." : game.egg.stage >= 6 ? "Tu huevo se mueve: puede abrirse cualquier día. ¡No faltes mañana!" : "Tu huevo crece cada día que entras. Cuanto más aguantes, mejor el premio.",
        go: "Ver mi huevo",
        href: "/juego/objetivos/racha",
        color: COLOR.naranja,
      });
    if (game.missions.open && game.missions.left > 0 && !game.missions.claimed)
      add({
        kind: "misiones",
        group: "misiones",
        score: game.missions.left === 1 ? 57 : 44,
        emoji: "🎯",
        eyebrow: "Misiones de hoy",
        title: game.missions.left === 1 ? "Te falta una" : `Te faltan ${game.missions.left}`,
        text: `${game.missions.next ? `${game.missions.next}. ` : ""}Al acabarlas se abre un cofre sorpresa.`,
        go: "Ver las misiones",
        href: "/juego/objetivos/misiones",
        color: COLOR.morado,
        progress: ((game.missions.total - game.missions.left) / Math.max(1, game.missions.total)) * 100,
      });
  }

  // La comunidad
  if (f.unread)
    add({ kind: "avisos", group: "comunidad", score: 66, emoji: "💬", eyebrow: "Comunidad", title: f.unread.n === 1 ? "Tienes una novedad" : `Tienes ${f.unread.n} novedades`, text: `${short(f.unread.from, 30)} ${f.unread.kind === "reply" ? "te ha respondido" : f.unread.kind === "comment" ? "ha comentado tu publicación" : "te ha dado un Paúnto"}.`, go: "Verla", href: `/community/${f.unread.postId}`, color: COLOR.rosa });
  if (f.news && f.now - f.news.at < 3 * DAY)
    add({ kind: "novedad", group: "comunidad", score: game ? 48 : 64, emoji: "📣", eyebrow: "Novedad de Pau", title: short(formalTitle(f.news.title), 60), text: "Acaba de publicarlo en la comunidad.", go: "Leerlo", href: `/community/${f.news.id}`, color: COLOR.azul });
  if (!f.hasSpoken && !f.admin && totalDone >= 1)
    add({ kind: "presentate", group: "comunidad", score: game ? 43 : 56, emoji: "👋", eyebrow: "Comunidad", title: "Preséntate", text: "Cuéntanos quién eres y para qué quieres la IA. Te contestamos seguro.", go: "Saludar", href: "/community", color: COLOR.rosa });
  if (!f.hasPhoto && !f.admin)
    add({ kind: "foto", group: "perfil", score: totalDone < 3 ? 10 : game ? 30 : 45, emoji: "📷", eyebrow: "Tu perfil", title: "Pon tu foto", text: "Así tus compañeros te reconocen.", go: "Ponerla", href: "/perfil", color: COLOR.gris });
  if (f.certificate && f.now - f.certificate.at < 7 * DAY)
    add({ kind: "certificado", group: "logro", score: 59, emoji: "🎓", eyebrow: "¡Enhorabuena!", title: "Tu certificado está listo", text: `Has terminado «${short(f.certificate.title, 44)}».`, go: "Verlo", href: `/certificado/${f.certificate.id}`, color: COLOR.oro });

  // Para completar (sobre todo en Master, que no tiene juego)
  const all = order.filter((x) => phaseOf(x.c.shelf).key !== "aparte");
  const finishedMain = all.filter((x) => x.finished).length;
  add({ kind: "avance", group: "avance", score: game ? 20 : 55, emoji: "📚", eyebrow: "Tu avance", title: finishedMain ? `${finishedMain} de ${all.length} cursos` : totalDone ? `${plural(totalDone, "lección hecha", "lecciones hechas")}` : "Mira todo lo que hay", text: finishedMain ? "Es lo que llevas terminado del plan de estudios." : totalDone ? `El plan de estudios tiene ${all.length} cursos, a tu ritmo.` : `${all.length} cursos, por orden y a tu ritmo.`, go: game ? "Ver los cursos" : "Ver el plan de estudios", href: "/classroom", color: COLOR.azul, progress: all.length && totalDone ? Math.max(2, (finishedMain / all.length) * 100) : undefined });
  if (!f.news || f.now - f.news.at >= 3 * DAY)
    add({ kind: "comunidad", group: "comunidad", score: 18, emoji: "💬", eyebrow: "Comunidad", title: "¿Alguna duda?", text: "Pregunta lo que quieras: te responden Pau y los compañeros.", go: "Ir a la comunidad", href: "/community", color: COLOR.rosa });
  add({ kind: "calendario", group: "clase", score: 16, emoji: "📅", eyebrow: "Calendario", title: "Las clases en directo", text: "Mira cuándo es la próxima y apúntatela.", go: "Ver el calendario", href: "/calendar", color: COLOR.morado });

  s.sort((a, b) => b.score - a.score);

  // ---------- Lo que no puede esperar se adelanta ----------
  const urgent = s.find((x) => (x.group === "clase" && x.score >= 99) || (x.kind === "defensa" && (game?.defenses.find((d) => d.mine)?.hours ?? 99) < 3));
  let hero = learn;
  let bumped: HomeHero | null = null;
  if (urgent || !learn) {
    const x = urgent ?? s[0];
    hero = { kind: x.kind, eyebrow: x.eyebrow, title: x.title, text: x.text, note: null, go: x.go, href: x.href, cover: null, emoji: x.emoji, progress: null };
    bumped = learn;
    s.splice(s.indexOf(x), 1);
    for (let i = s.length - 1; i >= 0; i--) if (s[i].group === x.group) s.splice(i, 1);
    if (!learn && !urgent) hero = { ...hero, eyebrow: "Has terminado todos los cursos", text: `${hero.title}${/[.!?]$/.test(hero.title) ? "" : "."} ${hero.text}`, title: "¡Lo has hecho todo!" };
  }

  const signals: HomeSignal[] = [];
  for (const x of s) {
    if (signals.length >= 3) break;
    if (signals.some((y) => y.group === x.group || y.href === x.href)) continue;
    if (x.href === hero!.href) continue;
    signals.push(x);
  }

  // ---------- 3. Cursos ----------
  const tiles: HomeTile[] = [];
  const tile = (st: Status | null | undefined, label: string) => {
    if (!st || tiles.length >= 3 || tiles.some((t) => t.id === st.c.id)) return;
    // El de arriba no se repite, salvo que algo urgente le haya quitado el sitio
    if (st.c.id === heroId && !bumped) return;
    tiles.push({
      id: st.c.id,
      label: st.c.locked ? "Se abre al terminar el tuyo" : label,
      title: st.c.title,
      text: st.done ? `${st.done} de ${st.total} lecciones` : plural(st.total, "lección", "lecciones"),
      href: st.c.locked ? `/classroom/${st.c.id}` : lessonHref(st.c, pending(st)),
      cover: st.c.cover,
      pct: st.total ? Math.round((st.done / st.total) * 100) : 0,
    });
  };
  const top = order.find((x) => x.c.id === heroId) ?? null;
  if (bumped) tile(top, bumped.kind === "primera" ? "Empieza por aquí" : bumped.kind === "empezar" ? "El que sigue" : "Sigue donde lo dejaste");
  const others = going.filter((x) => x.c.id !== heroId);
  tile(others[0], "Lo tienes a medias");
  // El que sigue al curso que está haciendo (y, si aún hay sitio, el de después)
  const skip = new Set([heroId]);
  let from = top ?? lastDone;
  let n = nextCourse(order, from, skip);
  // Si arriba ya sale «el que sigue», este es el de después
  tile(n, learn?.kind === "empezar" && !bumped ? "Después" : "El que sigue");
  const wished = open.find((x) => f.watch.has(x.c.id) && !x.finished && x.c.id !== heroId);
  tile(wished, "En tu lista");
  // Si va por su cuenta en una especialidad y tiene El camino a medias o sin hacer, se lo recordamos
  if (from && phaseOf(from.c.shelf).key !== "tronco" && phaseOf(from.c.shelf).key !== "bienvenida")
    tile(open.find((x) => x.c.shelf === "El camino" && !x.finished && !x.started), "De El camino");
  // Curso recién salido, de algo que ya le interesa
  // (los del primer día de la escuela no son nuevos: se pusieron todos a la vez)
  const opening = Math.min(...order.map((x) => at(x.c.created))) + 3 * DAY;
  if (totalDone >= 5) {
    const likes = new Set(order.filter((x) => x.started).map((x) => x.c.shelf));
    tile(
      open.filter((x) => !x.done && at(x.c.created) > opening && f.now - at(x.c.created) < 14 * DAY && likes.has(x.c.shelf)).sort((a, b) => at(b.c.created) - at(a.c.created))[0],
      "Curso nuevo",
    );
  }
  tile(others[1], "Lo tienes a medias");
  for (let i = 0; i < 3 && tiles.length < 3 && n; i++) {
    skip.add(n.c.id);
    from = n;
    n = nextCourse(order.filter((x) => !x.c.locked || x === n), from, skip);
    tile(n, "Más adelante");
  }

  // ---------- El saludo ----------
  const bits: string[] = [];
  if (game && f.streak >= 2) bits.push(`🔥 ${plural(f.streak, "día seguido", "días seguidos")}`);
  if (totalDone) bits.push(`📘 ${plural(totalDone, "lección hecha", "lecciones hechas")}`);
  const ended = order.filter((x) => x.finished).length;
  if (ended) bits.push(`🎓 ${plural(ended, "curso terminado", "cursos terminados")}`);
  const back = f.daysAway >= 7;
  return {
    hello: back ? `¡Qué alegría verte${first && `, ${first}`}!` : first ? `Hola, ${first}` : "¡Hola!",
    // Cada dato va entero en su línea
    line: bits.length ? bits.map((b) => b.replace(/ /g, "\u00a0")).join(" · ") : "Esto es lo mejor para empezar hoy.",
    hero: hero!,
    signals,
    courses: tiles,
  };
}
