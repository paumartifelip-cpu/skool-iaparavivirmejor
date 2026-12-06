/** Las pantallas del juego, en el orden de la fila de arriba (como los juegos de la consola). */
export type GameNav = { href: string; name: string; emoji: string; bg: string };

// Primero La vuelta al mundo (el juego principal) y después los juegos de antes, que siguen funcionando.
export const GAME_NAV: GameNav[] = [
  { href: "/juego", name: "La vuelta al mundo", emoji: "🌍", bg: "radial-gradient(circle at 30% 30%,#2f6bff,#0b1640 55%,#06122e 90%)" },
  { href: "/juego/tienda", name: "Tienda", emoji: "🎁", bg: "linear-gradient(160deg,#ffcd2e,#c77700)" },
  { href: "/juego/retos", name: "Puzles", emoji: "🧩", bg: "linear-gradient(160deg,#0a84ff,#0b2a6b)" },
  { href: "/juego/carta", name: "Tu carta", emoji: "🃏", bg: "linear-gradient(160deg,#c8a24a,#3a2a08)" },
  { href: "/juego/division", name: "Divisiones", emoji: "🏆", bg: "linear-gradient(160deg,#ff9f0a,#7a2e00)" },
  { href: "/juego/temporada", name: "Temporada", emoji: "🌟", bg: "linear-gradient(160deg,#ff2d55,#ff9f0a)" },
  { href: "/logros", name: "Logros", emoji: "🏅", bg: "linear-gradient(160deg,#bf5af2,#3a0b5a)" },
  { href: "/juego/ciudad", name: "Ciudades", emoji: "🏙️", bg: "linear-gradient(160deg,#00c2a8,#04384a)" },
];

export const gameNavFor = (path: string) => GAME_NAV.find((g) => path === g.href || (g.href !== "/juego" && path.startsWith(g.href + "/")));

