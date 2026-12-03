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
    throw e;
  }
}
