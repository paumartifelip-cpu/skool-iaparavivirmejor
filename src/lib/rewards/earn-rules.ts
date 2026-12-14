/**
 * Monedas que se ganan fuera de las partidas (las usan el servidor, los textos y la página «Cómo se juega»).
 * Si cambias un número aquí, cambia en todas partes a la vez.
 */
export const EARN = {
  /** Cada lección completada. */
  lesson: 4,
  /** Cada cromo nuevo del álbum (de curso o de temporada). */
  card: 10,
  /** Curso dorado: todos sus tests aprobados. */
  holo: 15,
  /** Cada Paúnto («me gusta») que te dan en la comunidad. */
  like: 1,
} as const;

/** El cofre sorpresa de las misiones del día: casi siempre de `min` a `max`; a veces `mid`, y muy de vez en cuando `big`. */
export const DAILY_CHEST = { min: 5, max: 12, mid: 20, midPct: 15, big: 40, bigPct: 5 } as const;

/** Tests de las lecciones: se aprueba con el 80 % (8 de 10) y aprobarlo completa la lección; aprobar da `XP_PASS` monedas y hacer pleno, `XP_PERFECT` más. */
export const QUIZ_PASS = 0.8;
export const XP_PASS = 3;
export const XP_PERFECT = 3;
