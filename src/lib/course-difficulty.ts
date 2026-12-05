/** Dificultad de un curso y los sobres que da al terminarlo (además del cromo). Se puede usar en cliente. */
export const DIFFICULTY = [
  { id: 1, name: "Fácil", packs: 1 },
  { id: 2, name: "Media", packs: 2 },
  { id: 3, name: "Difícil", packs: 3 },
  { id: 4, name: "Épica", packs: 5 },
] as const;

/** 0 = automática: según cuántas lecciones tiene. */
export function difficultyOf(difficulty: number | null | undefined, lessons: number) {
  const id = difficulty && difficulty >= 1 && difficulty <= 4 ? difficulty : lessons <= 6 ? 1 : lessons <= 15 ? 2 : lessons <= 30 ? 3 : 4;
  return DIFFICULTY[id - 1];
}
