"use client";

import { usePathname } from "next/navigation";

/** Rutas → nombre del apartado. La primera que encaje manda (las más concretas, antes). */
const NAMES: [string, string][] = [
  ["/inicio", "Inicio"],
  ["/community", "Comunidad"],
  ["/classroom", "Cursos"],
  ["/ver", "Cursos"],
  ["/album", "Álbum"],
  ["/juego/objetivos", "Objetivos"],
  ["/juego/pasaporte", "Objetivos"],
  ["/juego/retos", "Objetivos"],
  ["/juego/temporada", "Objetivos"],
  ["/logros", "Logros"],
  ["/juego", "Juego"],
  ["/tienda", "Tienda"],
  ["/calendar", "Calendario"],
  ["/members", "Miembros"],
  ["/map", "Miembros"],
  ["/perfil", "Mi perfil"],
  ["/settings", "Ajustes"],
  ["/search", "Buscar"],
  ["/about", "La escuela"],
  ["/yo", "Tú"],
];

/**
 * En el móvil, la cabecera dice dónde estás con letra clara (no enorme) («Inicio», «Cursos»…), como en las apps.
 * Si la ruta no es de ningún apartado, sale el nombre corto de la escuela.
 */
export default function SectionName({ fallback }: { fallback: string }) {
  const pathname = usePathname();
  const name = NAMES.find(([p]) => pathname === p || pathname.startsWith(p + "/"))?.[1] ?? fallback;
  return <span data-section-name className="truncate text-[21px] font-semibold leading-none tracking-[-0.02em] sm:hidden">{name}</span>;
}
