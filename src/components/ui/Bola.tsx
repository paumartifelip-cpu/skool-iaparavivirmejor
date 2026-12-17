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
] as const;
export type BolaName = (typeof BOLAS)[number];

/** Pon `alt` solo si el icono va solo, sin una palabra al lado que diga lo mismo. */
export default function Bola({ name, size = 24, alt = "", className = "" }: { name: BolaName; size?: number; alt?: string; className?: string }) {
  const big = size > 64;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`/iconos/${name}${big ? "@2x" : ""}.webp`}
      srcSet={big ? undefined : `/iconos/${name}.webp 1x, /iconos/${name}@2x.webp 2x`}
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
