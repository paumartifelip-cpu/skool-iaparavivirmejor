/**
 * ruleta.paumartifelip.com (Pau, 24-12-2026): un árbol de Navidad con cinco regalos debajo (antes era una ruleta; la dirección
 * y las tablas conservan el nombre). Cada regalo lleva un cuento de Colorín Colorado; a los de Skool les puede salir el bono.
 * Los textos de los cuentos están en la base de datos (tabla ruleta_cuentos, scripts/ruleta-cuentos.mjs), nunca aquí:
 * el repositorio es público.
 */
export type Group = "skool" | "nuevo";

/** false = «Abre muy pronto»: no se piden datos ni se abre nada (salvo en ?prueba=1, que no guarda nada). */
export const OPEN = false;

export const BONUS = "20 $";
/** De cada cuántos regalos sale uno con el bono (0 = nunca). Como mucho uno por persona. */
export const BONUS_ONE_IN: Record<Group, number> = { skool: 8, nuevo: 0 };

/** Regalos por persona (Pau, 24-12-2026: cinco). */
export const GIFTS = 5;

export type Story = { num: number; title: string; ref: string; body: string };
/** gift: qué caja del árbol es (0 a 4). */
export type Prize = { gift: number; bonus: boolean; story: Story | null };
export type Past = { group: Group; first: string; prizes: Prize[] };
