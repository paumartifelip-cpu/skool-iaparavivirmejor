/**
 * Iconos de la escuela: la bola de pelo naranja del logo con un objeto (racha, monedas, cofre…).
 * Son imágenes fijas (webp transparente, 128 px y 256 px para pantallas nítidas), sin animación.
 */
export const BOLAS = [
  "inicio",
  "comunidad",
  "cursos",
  "juego",
  "album",
  "objetivos",
  "calendario",
  "miembros",
  "racha",
  "monedas",
  "cofre",
  "tienda",
  "logros",
  "defender",
  "batalla",
  "pasaporte",
  "huevo",
  "bloqueado",
  "pauntos",
  // Bolitas de colores para los bloques (también en 512 px, @4x)
  "b-aprender",
  "b-jugar",
  "b-comunidad",
  "b-premios",
  "b-mapa",
  "b-equipo",
  "b-tienda",
  "b-objetivos",
  "b-calendario",
  // Objetos solos, sin bolita, con el mismo estilo
  "o-racha",
  "o-monedas",
  "o-pauntos",
  "o-sobre",
  "o-lote",
  "o-sobre-oro",
  "o-ataque",
  "o-escudo",
  "o-cofre",
  "o-trofeo",
] as const;
export type BolaName = (typeof BOLAS)[number];

/** Las que además tienen versión de 512 px (`@4x`), para mostrarlas grandes. */
const BIG: ReadonlySet<BolaName> = new Set<BolaName>(["b-aprender", "b-jugar", "b-comunidad", "b-premios", "b-mapa", "b-equipo", "b-tienda", "b-objetivos", "b-calendario"]);

/** Pon `alt` solo si el icono va solo, sin una palabra al lado que diga lo mismo. */
export default function Bola({ name, size = 24, alt = "", className = "" }: { name: BolaName; size?: number; alt?: string; className?: string }) {
  const big = size > 64;
  const has4x = BIG.has(name);
  const src = has4x && size > 128 ? `/iconos/${name}@4x.webp` : `/iconos/${name}${big ? "@2x" : ""}.webp`;
  const srcSet = !big
    ? `/iconos/${name}.webp 1x, /iconos/${name}@2x.webp 2x`
    : has4x && size <= 128
      ? `/iconos/${name}@2x.webp 1x, /iconos/${name}@4x.webp 2x`
      : undefined;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      srcSet={srcSet}
      width={size}
      height={size}
      alt={alt}
      aria-hidden={alt ? undefined : true}
      decoding="async"
      draggable={false}
      className={`inline-block shrink-0 select-none object-contain ${className}`}
      style={{ width: size, height: size }}
    />
  );
}
