/** Las pantallas del juego, en el orden de la fila de arriba (como los juegos de la consola). */
export type GameNav = { href: string; name: string; emoji: string; bg: string };

// La vuelta al mundo es el juego. Los juegos de antes se esconden (sus datos se quedan): ver docs/juego-vuelta-al-mundo.md, sección 16.
export const GAME_NAV: GameNav[] = [
  { href: "/juego/personajes", name: "Personajes", emoji: "🃏", bg: "linear-gradient(160deg,#5b2be0,#0a84ff)" },
  { href: "/tienda", name: "Para lucir", emoji: "🎁", bg: "linear-gradient(160deg,#ffcd2e,#c77700)" },
  { href: "/leaderboards", name: "Clasificación", emoji: "📊", bg: "linear-gradient(160deg,#64d2ff,#1b3a8a)" },
  { href: "/logros", name: "Logros", emoji: "🏅", bg: "linear-gradient(160deg,#bf5af2,#3a0b5a)" },
];

export const gameNavFor = (path: string) => GAME_NAV.find((g) => path === g.href || path.startsWith(g.href + "/"));
