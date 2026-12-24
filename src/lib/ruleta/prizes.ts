/**
 * Los premios de ruleta.paumartifelip.com. Los decide Pau: aquí no se inventa ninguno.
 * Mientras una lista esté vacía, la ruleta sale con «?» y no se puede girar ni se pide ningún dato.
 *
 * Para abrirla falta (hacerlo junto con los premios): sortear en el servidor, guardar cada giro (uno por email)
 * y contar en /legal/privacidad qué se guarda.
 */
export type Group = "skool" | "nuevo";

export const PRIZES: Record<Group, string[]> = {
  /** Quien ya está en la academia de Pau en Skool: premios mejores. */
  skool: [],
  /** Quien todavía no está. */
  nuevo: [],
};

/** Trozos que se dibujan mientras no hay premios. */
export const EMPTY_SLICES = 8;
