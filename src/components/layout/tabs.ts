/**
 * Las pestañas de la escuela, sin «use client»: las usan la cabecera (NavTabs), el recorrido y la página /yo
 * (que es del servidor y no puede leer constantes de un archivo de cliente).
 */
/** Pestañas principales de la barra superior. */
export const TABS = [
  { href: "/inicio", label: "Inicio", also: [] as string[] },
  { href: "/community", label: "Comunidad", also: [] },
  { href: "/classroom", label: "Cursos", also: [] },
  { href: "/album", label: "Álbum", also: [] },
  { href: "/juego", label: "Juego", also: ["/tienda"] },
  { href: "/juego/objetivos", label: "Objetivos", also: ["/juego/pasaporte", "/juego/retos", "/juego/temporada", "/logros"] },
  { href: "/calendar", label: "Calendario", also: [] },
  { href: "/members", label: "Miembros", also: ["/map"] },
];

/** En el móvil, la barra de abajo lleva 4 pestañas grandes (en Master, las 5 que hay). */
export const MOBILE_MAIN = new Set(["/inicio", "/community", "/classroom", "/juego"]);
/** Lo que no cabe en la barra y va en /yo (móvil; entre 640 y 767 px, en el menú de tu foto). */
export const MENU_TABS = TABS.filter((t) => !MOBILE_MAIN.has(t.href));
