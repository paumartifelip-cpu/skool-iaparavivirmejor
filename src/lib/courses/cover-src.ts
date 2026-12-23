import SMALL from "@/lib/courses/small-covers.json";

const marks = SMALL as Record<string, string>;

/**
 * Las portadas de /seed/covers tienen versiones de 480 y 720 px (scripts/portadas-pequenas.mjs): el navegador baja la que
 * le hace falta. Si una portada no las tiene (recién añadida o subida desde la web), se usa la grande y ya está.
 */
export function coverSet(src: string | null | undefined): string | undefined {
  const name = src?.match(/^\/seed\/covers\/([^/?]+)\.webp$/)?.[1];
  const mark = name && marks[name];
  if (!mark) return undefined;
  const p = (w: number) => `/seed/covers/p/${encodeURIComponent(name)}-${mark}-${w}.webp ${w}w`;
  return `${p(480)}, ${p(720)}, ${src} 960w`;
}
