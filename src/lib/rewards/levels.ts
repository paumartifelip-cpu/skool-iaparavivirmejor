import { rankFor, rankName } from "@/lib/game/vm-rules";

/**
 * Un solo rango para todo (docs/juego-vuelta-al-mundo.md, 9.5): el del juego, que sube con lo que aprendes y juegas.
 * Aquí, como número que empieza en 1 (rango 0 = 1) para la insignia de la foto, el acceso a cursos y las celebraciones.
 * Se usa en el servidor y en el navegador.
 */
export const levelFor = (xp: number) => rankFor(xp) + 1;

/** Nombre del rango: «Bronce I», «Plata III»… */
export const levelName = (level: number) => rankName(Math.max(0, level - 1)).label;
