// Cuando se publica una versión nueva, una página abierta de la anterior puede pedir cosas que ya no existen
// (una acción con otro id o un trozo de código que ya no está). En vez de fallar sin más, se recarga.

const STALE = /was not found on the server|failed-to-find-server-action|unexpected response was received from the server|ChunkLoadError|Loading chunk [\w-]+ failed|Failed to fetch dynamically imported module/i;

export function isStaleVersion(e: unknown): boolean {
  const msg = e instanceof Error ? `${e.name} ${e.message}` : typeof e === "string" ? e : "";
  return STALE.test(msg);
}

/** Recarga una sola vez por minuto (si el fallo sigue tras recargar, no entra en bucle). */
export function reloadForNewVersion() {
  if (typeof window === "undefined") return;
  try {
    const last = Number(sessionStorage.getItem("recarga-version") || 0);
    if (Date.now() - last < 60_000) return;
    sessionStorage.setItem("recarga-version", String(Date.now()));
  } catch {
    // sin sessionStorage: recarga igual
  }
  setTimeout(() => window.location.reload(), 400);
}
