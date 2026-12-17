import { TEAMS, type TeamId } from "@/lib/game/vm-rules";

/** Colores del mapa: los mismos para la tarjeta gráfica y para el dibujo sencillo. */
export type RGB = [number, number, number];
export const FREE: RGB = [75, 81, 93]; // país libre: gris de «bloqueado», con rayas
const FREE_ON: RGB = [106, 113, 128];
export const FREE_EDGE: RGB = [34, 38, 44];
const FREE_LINE: RGB = [54, 59, 68];

export const rgb = (hex: string): RGB => {
  const n = parseInt(hex.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
};
export const shade = (c: RGB, f: number) => c.map((v) => Math.min(255, Math.round(v * f))) as RGB;
const white = (c: RGB, f: number) => c.map((v) => Math.round(v + (255 - v) * f)) as RGB;
export const css = (c: RGB) => `rgb(${c[0]},${c[1]},${c[2]})`;

/** Relleno, canto, bisel de luz y frontera de un país. */
export function paint(owner: TeamId | null | undefined, on: boolean): RGB[] {
  if (!owner) return [on ? FREE_ON : FREE, FREE_EDGE, white(FREE_EDGE, 0.28), FREE_LINE];
  const c = rgb(TEAMS[owner].color);
  const edge = shade(c, 0.62);
  return [on ? white(c, 0.15) : c, edge, white(edge, 0.55), shade(c, 0.8)];
}
