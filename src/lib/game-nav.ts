/** Las pantallas del juego, en el orden de la fila de arriba (como los juegos de la consola). */
export type GameNav = { href: string; name: string; emoji: string; bg: string };

// Primero La vuelta al mundo (el juego principal) y después los juegos de antes, que siguen funcionando.
export const GAME_NAV: GameNav[] = [
  { href: "/juego", name: "La vuelta al mundo", emoji: "🌍", bg: "radial-gradient(circle at 30% 30%,#2f6bff,#0b1640 55%,#06122e 90%)" },
  { href: "/juego/equipo", name: "Tu Equipo", emoji: "🏆", bg: "linear-gradient(160deg,#5b2be0,#0a84ff)" },
  { href: "/juego/tirada", name: "La tirada", emoji: "🎲", bg: "radial-gradient(circle at 50% 30%,#2f7bff 0%,#0b2a6b 60%,#06122e 100%)" },
  { href: "/juego/familias", name: "Familias", emoji: "👨‍👩‍👧", bg: "linear-gradient(160deg,#5b2be0,#1c0b4f)" },
  { href: "/tienda", name: "Tienda", emoji: "🎁", bg: "linear-gradient(160deg,#ffcd2e,#c77700)" },
  { href: "/juego/retos", name: "Retos", emoji: "🧩", bg: "linear-gradient(160deg,#0a84ff,#0b2a6b)" },
  { href: "/juego/carta", name: "Tu carta", emoji: "🃏", bg: "linear-gradient(160deg,#c8a24a,#3a2a08)" },
  { href: "/juego/division", name: "Divisiones", emoji: "🏆", bg: "linear-gradient(160deg,#ff9f0a,#7a2e00)" },
  { href: "/juego/semana", name: "Tu semana", emoji: "⭐", bg: "radial-gradient(circle at 50% 20%,#5a4a1a,#0d0d0d 70%)" },
  { href: "/juego/temporada", name: "Temporada", emoji: "🌟", bg: "linear-gradient(160deg,#ff2d55,#ff9f0a)" },
  { href: "/leaderboards", name: "Clasificación", emoji: "📊", bg: "linear-gradient(160deg,#64d2ff,#1b3a8a)" },
  { href: "/logros", name: "Logros", emoji: "🏅", bg: "linear-gradient(160deg,#bf5af2,#3a0b5a)" },
  { href: "/juego/piques", name: "Piques", emoji: "⚡", bg: "linear-gradient(160deg,#ff3b6b,#5a0b4d)" },
  { href: "/juego/ciudad", name: "Tu ciudad", emoji: "🏙️", bg: "linear-gradient(160deg,#00c2a8,#04384a)" },
  { href: "/juego/pandillas", name: "Pandillas", emoji: "👥", bg: "linear-gradient(160deg,#34c759,#0b3d2a)" },
  { href: "/juego/mundo", name: "El mundo", emoji: "🌍", bg: "radial-gradient(circle at 30% 30%,#1fa37a,#0b3d5a 50%,#06122e 90%)" },
];

export const gameNavFor = (path: string) => GAME_NAV.find((g) => path === g.href || (g.href !== "/juego" && path.startsWith(g.href + "/")));

/** Los juegos de antes (todo menos La vuelta al mundo, la clasificación y los logros), para la sección «Más juegos». */
export const OLD_GAMES = GAME_NAV.filter((g) => !["/juego", "/leaderboards", "/logros"].includes(g.href));
