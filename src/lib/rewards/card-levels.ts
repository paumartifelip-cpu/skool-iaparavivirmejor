/** Niveles y producción de los cromos (lo usan el servidor y el navegador). */

export const MAX_LEVEL = 5;
/** Coste para pasar del nivel N al N+1 (índice = nivel actual). */
export const LEVEL_COST: Record<number, { copies: number; coins: number }> = {
  1: { copies: 2, coins: 50 },
  2: { copies: 4, coins: 100 },
  3: { copies: 8, coins: 200 },
  4: { copies: 15, coins: 400 },
};

export const BASE_RATE: Record<string, number> = { comun: 1, plata: 2, oro: 4 };
export const MINT_CAP_HOURS = 24;

/** Monedas al día que produce un cromo. */
export function cardRate(rarity: string, level: number, holo: boolean) {
  return (BASE_RATE[rarity] ?? 1) * level * (holo ? 2 : 1);
}
