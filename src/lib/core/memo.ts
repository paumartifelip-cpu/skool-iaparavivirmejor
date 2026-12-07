import "server-only";

/**
 * Guarda un resultado unos segundos en memoria, para todas las visitas. Para cosas iguales para todos y caras
 * de calcular (clasificaciones) o que casi nunca cambian (nombre de la escuela): si entran 200 alumnos a la vez,
 * se pregunta una vez y no 200.
 * Si se indican tablas y esta copia de la web escribe en alguna, se olvida al momento (las demás copias, como
 * mucho, enseñan lo anterior durante `ttlMs`). Lo que aún no existe (null) no se guarda.
 */
type Entry = { at: number; value: unknown; tables?: RegExp };
const g = globalThis as unknown as { __memo?: Map<string, Entry> };
const store = (g.__memo ??= new Map());

export async function cached<T>(key: string, ttlMs: number, fn: () => Promise<T>, tables?: string[]): Promise<T> {
  const now = Date.now();
  const hit = store.get(key);
  if (hit && now - hit.at < ttlMs) return hit.value as T;
  // Se guarda el resultado (no la espera): en Cloudflare no se comparten esperas entre peticiones.
  const value = await fn();
  if (value == null) return value;
  if (store.size > 500) store.clear();
  store.set(key, { at: now, value, tables: tables && new RegExp(`\\b(${tables.join("|")})\\b`, "i") });
  return value;
}

/** Lo llama la base de datos tras cada escritura: olvida lo guardado de las tablas que toca. */
export function forgetWritten(sql: string) {
  for (const [k, e] of store) if (e.tables?.test(sql)) store.delete(k);
}
