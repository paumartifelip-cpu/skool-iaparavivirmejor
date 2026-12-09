import "server-only";
import { after } from "next/server";

/**
 * Ejecuta una tarea en segundo plano tras enviar la respuesta (p. ej. apuntar «última visita» o limpiar registros viejos).
 * Devuelve la promesa a `after()` para que Cloudflare Workers espere a que termine antes de cerrar el hilo.
 */
export function defer(fn: () => Promise<unknown>) {
  const run = async () => {
    try {
      await fn();
    } catch {
      // Trabajo secundario: nunca debe romper la respuesta principal.
    }
  };
  try {
    after(run);
  } catch {
    void run();
  }
}
