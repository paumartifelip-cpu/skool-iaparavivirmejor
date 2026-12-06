import "server-only";

/**
 * Guarda un resultado unos segundos en memoria. Para cosas iguales para todos y caras de calcular
 * (clasificaciones): si entran 200 alumnos a la vez, se calcula una vez y no 200.
 */
const g = globalThis as unknown as { __memo?: Map<string, { at: number; value: unknown }> };
const store = (g.__memo ??= new Map());

export async function cached<T>(key: string, ttlMs: number, fn: () => Promise<T>): Promise<T> {
  const now = Date.now();
  const hit = store.get(key);
  if (hit && now - hit.at < ttlMs) return hit.value as T;
  // Se guarda el resultado (no la espera): en Cloudflare no se comparten esperas entre peticiones.
  const value = await fn();
  if (store.size > 500) store.clear();
  store.set(key, { at: now, value });
  return value;
}
