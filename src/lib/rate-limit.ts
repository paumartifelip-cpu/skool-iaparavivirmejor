import "server-only";
import { UserError } from "./errors";

/**
 * Límite de uso por persona y acción (ventana deslizante en memoria del servidor).
 * Frena el spam y los abusos (miles de comentarios, subidas o intentos) sin molestar al uso normal.
 * Los administradores no tienen límite.
 */
type Rule = { max: number; windowMs: number; message: string };

export const LIMITS = {
  post: { max: 8, windowMs: 60 * 60_000, message: "Has publicado mucho en poco tiempo. Espera un rato antes de publicar otra vez." },
  comment: { max: 30, windowMs: 10 * 60_000, message: "Vas muy rápido comentando. Espera un par de minutos." },
  like: { max: 120, windowMs: 10 * 60_000, message: "Demasiados «me gusta» seguidos. Espera un momento." },
  lesson: { max: 120, windowMs: 10 * 60_000, message: "Demasiadas lecciones marcadas seguidas. Espera un momento." },
  quiz: { max: 120, windowMs: 10 * 60_000, message: "Demasiadas respuestas seguidas. Espera un momento." },
  watchlist: { max: 60, windowMs: 10 * 60_000, message: "Demasiados cambios en «Mi lista». Espera un momento." },
  profile: { max: 20, windowMs: 60 * 60_000, message: "Has cambiado tu perfil muchas veces. Inténtalo más tarde." },
  password: { max: 5, windowMs: 15 * 60_000, message: "Demasiados intentos de cambiar la contraseña. Espera 15 minutos." },
  game: { max: 150, windowMs: 10 * 60_000, message: "Vas muy rápido en el juego. Espera un par de minutos." },
  upload: { max: 15, windowMs: 60 * 60_000, message: "Has subido muchas imágenes. Inténtalo dentro de un rato." },
} satisfies Record<string, Rule>;

const g = globalThis as unknown as { __rate?: Map<string, number[]> };
const hits = (g.__rate ??= new Map());
let lastSweep = Date.now();

/** Devuelve false si se ha pasado del límite (y no cuenta el intento). */
export function allow(user: { id: string; role: string }, action: keyof typeof LIMITS): boolean {
  if (user.role === "admin") return true;
  const { max, windowMs } = LIMITS[action];
  const now = Date.now();
  // De vez en cuando se limpian las entradas viejas para que la memoria no crezca.
  if (now - lastSweep > 10 * 60_000) {
    lastSweep = now;
    for (const [k, v] of hits) if (!v.length || now - v[v.length - 1] > 60 * 60_000) hits.delete(k);
  }
  const key = `${action}:${user.id}`;
  const recent = (hits.get(key) ?? []).filter((t: number) => now - t < windowMs);
  if (recent.length >= max) {
    hits.set(key, recent);
    return false;
  }
  recent.push(now);
  hits.set(key, recent);
  return true;
}

/** Igual que allow, pero lanza un error legible para el usuario. */
export function limit(user: { id: string; role: string }, action: keyof typeof LIMITS) {
  if (!allow(user, action)) throw new UserError(LIMITS[action].message);
}
