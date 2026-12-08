import { levelLabel, levelOf } from "@/lib/game/vm-rules";

/**
 * Un solo nivel para todo (docs/juego-vuelta-al-mundo.md, 9.5): el del pasaporte, del 01 al 100.
 * Sale en la insignia de la foto, en la comunidad, en miembros y abre los cursos «por nivel».
 * Se usa en el servidor y en el navegador.
 */
export const levelFor = (xp: number) => levelOf(xp);

/** «Nivel 07» */
export const levelName = (level: number) => levelLabel(level);
