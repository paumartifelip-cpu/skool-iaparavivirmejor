import "server-only";
import { db } from "@/lib/core/db";
import { defer } from "@/lib/core/defer";
import { UserError } from "@/lib/core/errors";

/**
 * Límite de uso por persona y acción (ventana deslizante guardada en la base de datos).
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

/**
 * Devuelve false si se ha pasado del límite (y no cuenta el intento).
 * Se guarda en la base de datos: en Cloudflare cada petición puede ir a un servidor distinto,
 * así que la memoria no sirve para contar.
 */
export async function allow(user: { id: string; role: string }, action: keyof typeof LIMITS): Promise<boolean> {
  if (user.role === "admin") return true;
  const { max, windowMs } = LIMITS[action];
  const key = `${action}:${user.id}`;
  const since = `-${Math.round(windowMs / 1000)} seconds`;
  // De vez en cuando se quitan los registros viejos en segundo plano para no frenar la acción.
  if (Math.random() < 0.02) defer(() => db.prepare("DELETE FROM rate_hits WHERE at < datetime('now', '-2 hours')").run());
  // Apunta y cuenta en un solo viaje a la base de datos: la mitad de latencia y sin carreras.
  const { n, id } = (await db
    .prepare(
      `WITH ins AS (INSERT INTO rate_hits (key) VALUES (?) RETURNING ctid)
       SELECT (SELECT COUNT(*) FROM rate_hits WHERE key = ? AND at >= datetime('now', ?)) + 1 AS n,
              (SELECT ctid::text FROM ins) AS id`,
    )
    .get(key, key, since)) as { n: number; id: string };
  if (n <= max) return true;
  await db.prepare("DELETE FROM rate_hits WHERE ctid = ?::tid").run(id);
  return false;
}

/** Igual que allow, pero lanza un error legible para el usuario. */
export async function limit(user: { id: string; role: string }, action: keyof typeof LIMITS) {
  if (!(await allow(user, action))) throw new UserError(LIMITS[action].message);
}
