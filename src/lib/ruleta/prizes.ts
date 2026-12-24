/**
 * ruleta.paumartifelip.com (Pau, 24-12-2026): cada giro regala un cuento de Colorín Colorado. En la ruleta de los de Skool
 * hay además una casilla con el bono de 20 $; las demás casillas no llevan nada escrito.
 * Los textos de los cuentos están en la base de datos (tabla ruleta_cuentos, scripts/ruleta-cuentos.mjs), nunca aquí:
 * el repositorio es público.
 */
export type Group = "skool" | "nuevo";

/** false = «Abre muy pronto»: no se piden datos ni se puede girar (salvo en ?prueba=1, que no guarda nada). */
export const OPEN = false;

export const BONUS = "20 $";
/** Lo que pone en cada casilla («» = casilla normal, toca un cuento). Todas tocan con la misma probabilidad. */
export const SLICES: Record<Group, string[]> = {
  skool: [BONUS, "", "", "", "", "", "", ""],
  nuevo: ["", "", "", "", "", "", "", ""],
};

/** Tiradas por persona (Pau, 24-12-2026). */
export const SPINS = 5;

export type Story = { num: number; title: string; ref: string; body: string };
export type Prize = { bonus: boolean; story: Story | null };
export type SpinResult = { slot: number; prize: Prize; left: number };
export type Past = { group: Group; first: string; left: number; prizes: Prize[] };
