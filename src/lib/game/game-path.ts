import "server-only";
import { db } from "@/lib/core/db";
import { dayKey } from "@/lib/game/game";

/**
 * Primeros pasos (docs/juego-vuelta-al-mundo.md, 9.0): el juego se aprende con una lista de objetivos en orden.
 * Cada objetivo tiene su premio y, al reclamarlo, abre una parte del juego. Lo que se abre no se vuelve a cerrar.
 * Aquí solo están los datos y qué está abierto; comprobar y reclamar está en objectives.ts.
 * El administrador lo ve todo abierto.
 */

export type StepId = "mapa" | "pasaporte" | "racha" | "personajes" | "tienda" | "hoy" | "retos" | "puzles" | "social" | "logros";

/** Las partes del juego. Las que no tienen objetivo están abiertas desde el principio. */
type Step = { id: StepId; emoji: string; name: string; what: string; href: string; color: string };

export const PATH: Step[] = [
  { id: "mapa", emoji: "🌍", name: "Jugar", what: "Conquista países con tu equipo respondiendo preguntas de los cursos", href: "/juego", color: "#2f6bff" },
  { id: "pasaporte", emoji: "🛂", name: "Tu pasaporte", what: "Tu nivel del 01 al 100 y el premio de cada nivel", href: "/juego/pasaporte", color: "#c8a24a" },
  { id: "racha", emoji: "🔥", name: "La racha", what: "Cada día que aprendes o juegas, tu racha sube", href: "/juego/objetivos/racha", color: "#ff6b00" },
  { id: "tienda", emoji: "🛒", name: "La tienda", what: "Abre sobres, compra personajes del juego y ventajas con tus monedas", href: "/juego/tienda", color: "#ffb400" },
  { id: "personajes", emoji: "🃏", name: "Mis personajes", what: "Equipa personajes con habilidades para el mapa: empiezas con 1 hueco y se abren hasta 5", href: "/juego/personajes", color: "#bf5af2" },
  { id: "hoy", emoji: "🎁", name: "El cofre y las misiones", what: "Un cofre gratis cada pocas horas y misiones nuevas cada día", href: "/juego/objetivos/cofre", color: "#f59e0b" },
  { id: "retos", emoji: "⚔️", name: "Retar a otros equipos", what: "Ataca países de otros equipos y róbaselos", href: "/juego", color: "#ff453a" },
  // Puzles: escondidos de momento (ya no hay copias repetidas que entregar). El código sigue en /juego/retos.
  { id: "social", emoji: "🤝", name: "Juega con tu equipo", what: "Haz racha con un compañero de tu equipo", href: "/juego", color: "#34c759" },
  { id: "logros", emoji: "🏅", name: "Los logros", what: "Medallas por aprender, jugar, coleccionar y ayudar", href: "/juego/objetivos/logros", color: "#10b981" },
];

/**
 * El ritmo (Pau, 18-12-2026: «todo se abre demasiado rápido»; docs/juego-vuelta-al-mundo.md, 9.0).
 * Cada parte se abre como pronto el día de juego que pone aquí, y como mucho se abre UNA cosa nueva al día.
 * «Día de juego» = días distintos en los que has atacado (el primero es el 1; hoy cuenta aunque aún no hayas jugado).
 * Así quien vuelve tras una semana fuera no se encuentra todo abierto de golpe.
 */
export const OPEN_DAY: Partial<Record<StepId, number>> = { tienda: 2, personajes: 3, hoy: 4, retos: 5, social: 8, logros: 15 };
const BY_ID = new Map(PATH.map((s) => [s.id, s]));

export type GoalId = "primera" | "pais" | "sobre" | "lecciones" | "reto" | "curso" | "partidas" | "nivel";
export type Reward = { coins?: number; packs?: number; card?: boolean };

/** Los Primeros pasos, en orden. Cada uno enseña una sola cosa y abre la siguiente parte del juego. */
export const GOALS: { id: GoalId; emoji: string; goal: string; how: string; href: string; go: string; reward: Reward; opens: StepId | null; need?: number; /** Parte del juego que hace falta tener abierta para cumplirlo. */ needs?: StepId }[] = [
  // Lo primero, jugar una vez (la bienvenida dice lo mismo: «toca un país»). El primer ataque es guiado y se gana seguro.
  { id: "pais", emoji: "⚔️", goal: "Gana tu primer ataque", how: "Toca un país gris del mapa, pulsa Atacar y responde 3 preguntas. Este primero lo ganas seguro.", href: "/juego#mapa", go: "Jugar", reward: { card: true, packs: 1 }, opens: "tienda" },
  { id: "sobre", emoji: "🎁", goal: "Abre tu sobre", how: "En la Tienda, abre el sobre que te ha tocado.", href: "/juego/tienda", go: "Abrir", reward: { coins: 30 }, opens: "personajes", needs: "tienda" },
  // Después, aprender: las preguntas del juego salen de las lecciones.
  { id: "primera", emoji: "📘", goal: "Haz tu primera lección", how: "Las preguntas del juego salen de los cursos: cuanto más aprendes, más aciertas. Empieza por la primera de El Despertar, en Cursos.", href: "/classroom", go: "Aprender", reward: { coins: 20 }, opens: null },
  { id: "lecciones", emoji: "📘", goal: "Haz 3 lecciones", how: "Las preguntas del juego salen de los cursos: cuanto más aprendes, mejor juegas.", href: "/classroom", go: "Aprender", reward: { coins: 40 }, opens: "retos", need: 3 },
  { id: "reto", emoji: "🔥", goal: "Reta a otro equipo", how: "Ataca un país de otro equipo. Si ganas, es vuestro.", href: "/juego#mapa", go: "Jugar", reward: { packs: 1 }, opens: null, needs: "retos" },
  { id: "curso", emoji: "🎓", goal: "Termina tu primer curso", how: "Acaba todas sus lecciones: te llevas su cromo para el álbum (da monedas cada día) y su certificado.", href: "/classroom", go: "Aprender", reward: { packs: 2 }, opens: null },
  { id: "partidas", emoji: "🎮", goal: "Juega 10 partidas", how: "Ganes o pierdas, cada partida cuenta.", href: "/juego#mapa", go: "Jugar", reward: { coins: 80 }, opens: "social", need: 10 },
  { id: "nivel", emoji: "🥇", goal: "Consigue un personaje de Oro", how: "Sale en sobres (el sobre dorado lo trae seguro) o cómpralo en la tienda.", href: "/juego/personajes", go: "Mis personajes", reward: { packs: 3 }, opens: null },
];

export type PathStep = Step & {
  state: "open" | "next" | "locked";
  goal: (typeof GOALS)[number] | null;
  goalIndex: number;
  /** Si ya has hecho lo que pide y solo falta que llegue su día: la frase que lo dice («Mañana se abre la tienda»). */
  wait: string | null;
};

type Who = { id: string; role: string };

/** Objetivos ya reclamados. */
export const claimedGoals = async (userId: string) =>
  new Set((await db.prepare("SELECT goal FROM objective_claims WHERE user_id = ?").all(userId) as { goal: GoalId }[]).map((r) => r.goal));

/** Desde cuándo manda el ritmo de una novedad por día (hora UTC): quien entró en el juego antes conserva lo que tenía. */
const RITMO_DESDE = "2026-12-18 10:00:00";

/** Lo de antes que ya estaba abierto se queda abierto (nadie pierde lo que usaba). */
async function legacyOpen(userId: string): Promise<Set<StepId>> {
  // Las dos a la vez: cada viaje a la base de datos son ~20 ms en Cloudflare.
  const [steps, unlocks, member] = await Promise.all([
    db.prepare("SELECT step FROM path_open WHERE user_id = ?").all(userId) as Promise<{ step: StepId }[]>,
    db.prepare("SELECT code FROM vm_unlocks WHERE user_id = ?").all(userId) as Promise<{ code: string }[]>,
    db.prepare("SELECT joined_at FROM vm_members WHERE user_id = ?").get(userId) as Promise<{ joined_at: string } | undefined>,
  ]);
  const out = new Set<StepId>(steps.map((r) => r.step));
  const codes = new Set(unlocks.map((r) => r.code));
  const map: Record<string, StepId> = { tienda: "tienda", retos: "retos", personajes: "personajes", social: "social" };
  for (const [code, id] of Object.entries(map)) if (codes.has(code)) out.add(id);
  // El cofre, las misiones y los logros estaban abiertos para todos antes del ritmo nuevo (18-12-2026): quien ya jugaba los conserva
  if (member && member.joined_at < RITMO_DESDE) out.add("hoy").add("logros");
  return out;
}

/** En qué día de juego está (1 = el primero), si hoy ya ha jugado y si hoy ya se le ha abierto algo. */
async function playDays(userId: string) {
  const today = dayKey();
  const utcToday = new Date().toISOString().slice(0, 10);
  const [d, o] = await Promise.all([
    db.prepare("SELECT COUNT(DISTINCT day) AS n, COUNT(DISTINCT CASE WHEN day = ? THEN day END) AS t FROM vm_attacks WHERE user_id = ?").get(today, userId) as Promise<{ n: number; t: number }>,
    db.prepare("SELECT COUNT(*) AS n FROM path_open WHERE user_id = ? AND substr(at, 1, 10) = ?").get(userId, utcToday) as Promise<{ n: number }>,
  ]);
  const playedToday = Number(d.t) > 0;
  return { day: Number(d.n) - (playedToday ? 1 : 0) + 1, playedToday, openedToday: Number(o.n) > 0 };
}

const lower = (t: string) => t.charAt(0).toLowerCase() + t.slice(1);

/** La frase de cuándo se abre algo que ya te has ganado pero aún no le toca. */
function waitText(name: string, from: number, d: { day: number; playedToday: boolean }, blockedToday: boolean) {
  // Mañana: si hoy ya se ha abierto otra cosa, o si es el día siguiente al de hoy y hoy ya has jugado
  if ((blockedToday && from <= d.day) || (d.playedToday && from <= d.day + 1)) return `Mañana se abre ${lower(name)}.`;
  if (!d.playedToday && from <= d.day + 1) return `Juega hoy y mañana se abre ${lower(name)}.`;
  return `${name}: se abre cuando lleves ${from} días jugando (llevas ${d.playedToday ? d.day : d.day - 1}).`;
}

/** Qué partes del juego tiene abiertas un alumno y, de las cerradas, con qué objetivo se abren (y abre la que ya toca). */
export async function pathOf(user: Who): Promise<PathStep[]> {
  const admin = user.role === "admin";
  const [claimed, legacy, d] = await Promise.all([claimedGoals(user.id), legacyOpen(user.id), admin ? null : playDays(user.id)]);
  let nextGiven = false;
  let openedNow = d?.openedToday ?? false;
  const out: PathStep[] = [];
  for (const s of PATH) {
    const gi = GOALS.findIndex((g) => g.opens === s.id);
    const goal = gi >= 0 ? GOALS[gi] : null;
    const from = OPEN_DAY[s.id] ?? 1;
    let open = admin || legacy.has(s.id) || (!goal && from <= 1);
    let wait: string | null = null;
    // Ya ha hecho lo que pide: se abre si ha llegado su día y hoy aún no se ha abierto nada
    if (!open && d && (!goal || claimed.has(goal.id))) {
      if (d.day >= from && !openedNow) {
        open = true;
        openedNow = true;
        await db.prepare("INSERT INTO path_open (user_id, step) VALUES (?, ?) ON CONFLICT DO NOTHING").run(user.id, s.id);
      } else wait = waitText(s.name, from, d, openedNow);
    }
    const state = open ? "open" : !nextGiven ? ((nextGiven = true), "next") : "locked";
    out.push({ ...s, state, goal, goalIndex: gi, wait } as PathStep);
  }
  return out;
}

/** Lo siguiente que se abrirá solo con el paso de los días (para la línea «Mañana se abre…» de Jugar). */
export const upcomingOf = async (user: Who) => (await pathOf(user)).find((s) => s.state !== "open" && s.wait) ?? null;

export const pathIsOpen = async (user: Who, id: StepId) => (await pathOf(user)).find((s) => s.id === id)!.state === "open";

/** Si esa parte aún está cerrada, la devuelve (para enseñar el candado); si está abierta, null. */
export async function pathGate(user: Who, id: StepId): Promise<PathStep | null> {
  const s = (await pathOf(user)).find((x) => x.id === id)!;
  return s.state === "open" ? null : s;
}

export const stepOf = (id: StepId) => BY_ID.get(id)!;
