import type { BolaName } from "@/components/ui/Bola";

/**
 * Los iconos del juego en el móvil, en un solo sitio.
 * Bloques grandes de la portada: bolitas de colores. Objetos (cápsula, precios, sobres, ventajas): solo el objeto,
 * sin la bola de pelo (Pau, 17-12-2026: «la moneda debe ser solo la moneda, pero en su estilo»).
 */
export const BLOQUE = {
  mapa: "b-mapa",
  equipo: "b-equipo",
  tienda: "b-tienda",
  objetivos: "b-objetivos",
} as const satisfies Record<string, BolaName>;

export const OBJ = {
  racha: "o-racha",
  monedas: "o-monedas",
  pauntos: "o-pauntos",
  sobre: "o-sobre",
  lote: "o-lote",
  sobreOro: "o-sobre-oro",
  ataque: "o-ataque",
  escudo: "o-escudo",
  cofre: "o-cofre",
  trofeo: "o-trofeo",
} as const satisfies Record<string, BolaName>;
