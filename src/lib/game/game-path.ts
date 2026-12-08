import "server-only";
import { db } from "@/lib/core/db";

/**
 * Primeros pasos (docs/juego-vuelta-al-mundo.md, 9.0): el juego se aprende con una lista de objetivos en orden.
 * Cada objetivo tiene su premio y, al reclamarlo, abre una parte del juego. Lo que se abre no se vuelve a cerrar.
 * Aquí solo están los datos y qué está abierto; comprobar y reclamar está en objectives.ts.
 * El administrador lo ve todo abierto.
 */

export type StepId = "mapa" | "pasaporte" | "racha" | "personajes" | "tienda" | "retos" | "puzles" | "ciudades" | "social";

/** Las partes del juego. Las que no tienen objetivo están abiertas desde el principio. */
type Step = { id: StepId; emoji: string; name: string; what: string; href: string; color: string };

export const PATH: Step[] = [
  { id: "mapa", emoji: "🌍", name: "Jugar", what: "Conquista países con tu equipo respondiendo preguntas de los cursos", href: "/juego", color: "#2f6bff" },
  { id: "pasaporte", emoji: "🛂", name: "Tu pasaporte", what: "Tu nivel del 01 al 100 y el premio de cada nivel", href: "/juego/pasaporte", color: "#c8a24a" },
  { id: "racha", emoji: "🔥", name: "La racha", what: "Cada día que aprendes o juegas, tu racha sube", href: "/juego/objetivos", color: "#ff6b00" },
  { id: "personajes", emoji: "🃏", name: "Mis personajes", what: "Lleva 5 personajes: sus habilidades te ayudan en el mapa", href: "/juego/personajes", color: "#bf5af2" },
  { id: "tienda", emoji: "🛒", name: "La tienda", what: "Personajes, sobres, el cofre gratis y más con tus monedas", href: "/juego/tienda", color: "#ffb400" },
  { id: "retos", emoji: "⚔️", name: "Retar a otros equipos", what: "Ataca países de otros equipos y róbaselos", href: "/juego", color: "#ff453a" },
  { id: "puzles", emoji: "🧩", name: "Puzles", what: "Entrega copias repetidas a cambio de premios", href: "/juego/retos", color: "#0a84ff" },
  { id: "ciudades", emoji: "🏙️", name: "Ciudades", what: "Compra ciudades en los países de tu equipo: dan monedas cada día", href: "/juego/ciudad", color: "#00c2a8" },
  { id: "social", emoji: "🤝", name: "Juega con tu equipo", what: "Regala repetidos y haz racha con un compañero", href: "/juego/personajes", color: "#34c759" },
];
const BY_ID = new Map(PATH.map((s) => [s.id, s]));

export type GoalId = "primera" | "pais" | "sobre" | "lecciones" | "reto" | "puzle" | "curso" | "partidas" | "nivel";
export type Reward = { coins?: number; packs?: number; card?: boolean };

/** Los Primeros pasos, en orden. Cada uno enseña una sola cosa y abre la siguiente parte del juego. */
export const GOALS: { id: GoalId; emoji: string; goal: string; how: string; href: string; go: string; reward: Reward; opens: StepId | null; need?: number }[] = [
  // Lo primero, jugar una vez (la bienvenida dice lo mismo: «toca un país»). El primer ataque es guiado y se gana seguro.
  { id: "pais", emoji: "⚔️", goal: "Gana tu primer ataque", how: "Toca un país gris del mapa, pulsa Atacar y responde 3 preguntas. Este primero lo ganas seguro.", href: "/juego", go: "Jugar", reward: { card: true, packs: 1 }, opens: "personajes" },
  { id: "sobre", emoji: "🎁", goal: "Abre tu sobre", how: "En Mis personajes, abre el sobre que te ha tocado.", href: "/juego/personajes", go: "Abrir", reward: { coins: 30 }, opens: "tienda" },
  // Después, aprender: las preguntas del juego salen de las lecciones.
  { id: "primera", emoji: "📘", goal: "Haz tu primera lección", how: "Las preguntas del juego salen de los cursos: cuanto más aprendes, más aciertas. Empieza por la de «Tu siguiente paso», en Cursos.", href: "/classroom", go: "Aprender", reward: { coins: 20 }, opens: null },
  { id: "lecciones", emoji: "📘", goal: "Haz 3 lecciones", how: "Las preguntas del juego salen de los cursos: cuanto más aprendes, mejor juegas.", href: "/classroom", go: "Aprender", reward: { coins: 40 }, opens: "retos", need: 3 },
  { id: "reto", emoji: "🔥", goal: "Reta a otro equipo", how: "Ataca un país de otro equipo. Si ganas, es vuestro.", href: "/juego", go: "Jugar", reward: { packs: 1 }, opens: "puzles" },
  { id: "puzle", emoji: "🧩", goal: "Completa un Puzle", how: "Entrega las copias que te pide y llévate su premio.", href: "/juego/retos", go: "Puzles", reward: { coins: 60 }, opens: "ciudades" },
  { id: "curso", emoji: "🎓", goal: "Termina tu primer curso", how: "Acaba todas sus lecciones: te llevas su personaje y su certificado.", href: "/classroom", go: "Aprender", reward: { packs: 2 }, opens: null },
  { id: "partidas", emoji: "🎮", goal: "Juega 10 partidas", how: "Ganes o pierdas, cada partida cuenta.", href: "/juego", go: "Jugar", reward: { coins: 80 }, opens: "social", need: 10 },
  { id: "nivel", emoji: "⬆️", goal: "Sube un personaje de nivel", how: "Junta copias repetidas y súbelo en Mis personajes.", href: "/juego/personajes", go: "Mis personajes", reward: { packs: 3 }, opens: null },
];

export type PathStep = Step & { state: "open" | "next" | "locked"; goal: (typeof GOALS)[number] | null; goalIndex: number };

type Who = { id: string; role: string };

/** Objetivos ya reclamados. */
export const claimedGoals = async (userId: string) =>
  new Set((await db.prepare("SELECT goal FROM objective_claims WHERE user_id = ?").all(userId) as { goal: GoalId }[]).map((r) => r.goal));

/** Lo de antes que ya estaba abierto se queda abierto (nadie pierde lo que usaba). */
async function legacyOpen(userId: string): Promise<Set<StepId>> {
  // Las dos a la vez: cada viaje a la base de datos son ~20 ms en Cloudflare.
  const [steps, unlocks] = await Promise.all([
    db.prepare("SELECT step FROM path_open WHERE user_id = ?").all(userId) as Promise<{ step: StepId }[]>,
    db.prepare("SELECT code FROM vm_unlocks WHERE user_id = ?").all(userId) as Promise<{ code: string }[]>,
  ]);
  const out = new Set<StepId>(steps.map((r) => r.step));
  const codes = new Set(unlocks.map((r) => r.code));
  const map: Record<string, StepId> = { tienda: "tienda", retos: "retos", personajes: "personajes", social: "social" };
  for (const [code, id] of Object.entries(map)) if (codes.has(code)) out.add(id);
  return out;
}

/** Qué partes del juego tiene abiertas un alumno y, de las cerradas, con qué objetivo se abren. */
export async function pathOf(user: Who): Promise<PathStep[]> {
  const admin = user.role === "admin";
  const [claimed, legacy] = await Promise.all([claimedGoals(user.id), legacyOpen(user.id)]);
  let nextGiven = false;
  return PATH.map((s) => {
    const gi = GOALS.findIndex((g) => g.opens === s.id);
    const goal = gi >= 0 ? GOALS[gi] : null;
    const open = admin || !goal || claimed.has(goal.id) || legacy.has(s.id);
    const state = open ? "open" : !nextGiven ? ((nextGiven = true), "next") : "locked";
    return { ...s, state, goal, goalIndex: gi } as PathStep;
  });
}

export const pathIsOpen = async (user: Who, id: StepId) => (await pathOf(user)).find((s) => s.id === id)!.state === "open";

/** Si esa parte aún está cerrada, la devuelve (para enseñar el candado); si está abierta, null. */
export async function pathGate(user: Who, id: StepId): Promise<PathStep | null> {
  const s = (await pathOf(user)).find((x) => x.id === id)!;
  return s.state === "open" ? null : s;
}

export const stepOf = (id: StepId) => BY_ID.get(id)!;
