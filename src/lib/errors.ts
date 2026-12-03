// Errores «esperados» (validaciones, permisos) que el usuario debe leer tal cual.
// Next.js oculta el mensaje de cualquier error lanzado en una acción del servidor en producción,
// así que estos se devuelven como valor ({ actionError }) y el navegador los vuelve a lanzar.

export class UserError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UserError";
  }
}

export type ActionFailure = { actionError: string };

export function isActionFailure(v: unknown): v is ActionFailure {
  return typeof v === "object" && v !== null && typeof (v as ActionFailure).actionError === "string";
}

/** Ejecuta una acción y convierte los UserError en un valor que llega al navegador. */
export async function guard<A extends unknown[], R>(fn: (...a: A) => Promise<R>, args: A): Promise<R | ActionFailure> {
  try {
    return await fn(...args);
  } catch (e) {
    if (e instanceof UserError) return { actionError: e.message };
    // Errores de la base de datos que el alumno puede entender (sin detalles técnicos):
    const msg = e instanceof Error ? e.message : "";
    if (/UNIQUE constraint failed|PRIMARY KEY/i.test(msg)) return { actionError: "Eso ya estaba hecho. Recarga la página para verlo." };
    if (/database is locked|SQLITE_BUSY/i.test(msg)) return { actionError: "Hay mucha gente a la vez. Vuelve a intentarlo en unos segundos." };
    if (/FOREIGN KEY constraint failed/i.test(msg)) return { actionError: "Eso ya no existe. Recarga la página." };
    throw e;
  }
}
