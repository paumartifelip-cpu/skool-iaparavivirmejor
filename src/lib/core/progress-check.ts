import "server-only";
import { headers } from "next/headers";

/**
 * Logros y desbloqueos solo cambian cuando la alumna hace algo (terminar una lección, jugar, publicar…).
 * Se revisan justo después de cada acción suya y, si no, como mucho una vez cada 30 s: así ver páginas
 * no pregunta lo mismo a la base de datos una y otra vez.
 */
const CHECK_MS = 30_000;
const lastCheck = new Map<string, number>();
const inAction = async () => (await headers()).has("next-action");

/** Lo llama requireUser: si esta petición es una acción de la alumna, la próxima página vuelve a revisar. */
export async function noteAction(userId: string) {
  if (await inAction()) lastCheck.delete(userId);
}

export async function shouldCheckProgress(userId: string) {
  const now = Date.now();
  if (!(await inAction()) && now - (lastCheck.get(userId) ?? 0) < CHECK_MS) return false;
  if (lastCheck.size > 5000) lastCheck.clear();
  lastCheck.set(userId, now);
  return true;
}
