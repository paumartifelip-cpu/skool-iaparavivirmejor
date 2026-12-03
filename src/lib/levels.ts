// Niveles por puntos (1 «me gusta» recibido = 1 punto). Se usa en el servidor y en el navegador.
export const LEVEL_POINTS = [0, 5, 20, 65, 155, 515, 2015, 8015, 33015];

export const DEFAULT_LEVEL_NAMES = [
  "Curioso",
  "Aprendiz",
  "Explorador",
  "Creador",
  "Experto",
  "Maestro",
  "Mentor",
  "Leyenda",
  "Leyenda de la IA",
];

export function levelFor(points: number): number {
  let lvl = 1;
  LEVEL_POINTS.forEach((min, i) => {
    if (points >= min) lvl = i + 1;
  });
  return lvl;
}

/** Puntos que faltan para el siguiente nivel (null si ya está en el máximo). */
export function pointsToNext(points: number): number | null {
  const lvl = levelFor(points);
  return lvl >= LEVEL_POINTS.length ? null : LEVEL_POINTS[lvl] - points;
}

export function parseLevelNames(json: string | null | undefined): string[] {
  try {
    const arr = JSON.parse(json ?? "");
    if (Array.isArray(arr) && arr.length === LEVEL_POINTS.length) return arr.map(String);
  } catch {}
  return DEFAULT_LEVEL_NAMES;
}
