/**
 * Los templos de la racha. Cada día de racha pones una pieza; con TEMPLE_PIECES días seguidos terminas el templo,
 * te llevas su premio y queda en tu colección para siempre (aunque luego se rompa la racha).
 * Son seis templos distintos, cada uno con su paisaje y un premio mejor que el anterior. Después de Zeus vuelven
 * a empezar («Templo de Atenea II»…) con un premio fijo.
 */

/** Piezas de un templo = días seguidos de racha para terminarlo. */
export const TEMPLE_PIECES = 30;

export type TempleGift = { gold: number; coins: number; frame?: string; badge?: string };

export type TempleTheme = {
  sky: [string, string];
  sea: [string, string];
  hill: [string, string];
  stone: [string, string];
  col: [string, string, string];
  accent: string;
  sun: string;
  cloud: string;
  tree: [string, string];
  night?: boolean;
  bolt?: boolean;
};

export type Temple = { id: string; god: string; name: string; tagline: string; gift: TempleGift; theme: TempleTheme };

export const TEMPLES: Temple[] = [
  {
    id: "atenea",
    god: "Atenea",
    name: "Templo de Atenea",
    tagline: "Mármol blanco junto al mar",
    gift: { gold: 1, coins: 300, frame: "marmol" },
    theme: {
      sky: ["#9fcdf6", "#e6f2fd"],
      sea: ["#a8d3f2", "#cfe6f7"],
      hill: ["#f6eedc", "#e9dcc0"],
      stone: ["#fffdf6", "#efe4cd"],
      col: ["#fffcf3", "#f5ecda", "#dccfb2"],
      accent: "#f6c945",
      sun: "#ffe17a",
      cloud: "#ffffff",
      tree: ["#8fcf7e", "#4e9a55"],
    },
  },
  {
    id: "apolo",
    god: "Apolo",
    name: "Templo de Apolo",
    tagline: "Piedra dorada al atardecer",
    gift: { gold: 1, coins: 400, badge: "laurel" },
    theme: {
      sky: ["#ffb98a", "#ffe9c7"],
      sea: ["#f7c59a", "#fde3c4"],
      hill: ["#f7e3bd", "#e8c98f"],
      stone: ["#fff4d6", "#f0d28c"],
      col: ["#fff6dc", "#f6dc9e", "#d9b465"],
      accent: "#ff9f0a",
      sun: "#ffcf5a",
      cloud: "#fff4ea",
      tree: ["#b6c96a", "#6f8f3a"],
    },
  },
  {
    id: "poseidon",
    god: "Poseidón",
    name: "Templo de Poseidón",
    tagline: "Columnas azules sobre las olas",
    gift: { gold: 2, coins: 400, badge: "tridente" },
    theme: {
      sky: ["#7cc4f0", "#dff1fb"],
      sea: ["#3fa3dd", "#8fd0f2"],
      hill: ["#e6f0f2", "#c9dde2"],
      stone: ["#f4fbff", "#cfe6f2"],
      col: ["#f6fcff", "#d7ecf7", "#a7cbe0"],
      accent: "#14a3c7",
      sun: "#fff1a8",
      cloud: "#ffffff",
      tree: ["#7fcfb2", "#3b9a83"],
    },
  },
  {
    id: "artemisa",
    god: "Artemisa",
    name: "Templo de Artemisa",
    tagline: "Plata bajo la luna",
    gift: { gold: 2, coins: 500, badge: "luna" },
    theme: {
      sky: ["#1f2a5a", "#4b5a9a"],
      sea: ["#2b3d78", "#41579a"],
      hill: ["#59628f", "#3c4473"],
      stone: ["#f2f4ff", "#b9c0e0"],
      col: ["#f4f6ff", "#d4d9f0", "#9aa3cf"],
      accent: "#dfe6ff",
      sun: "#f4f1d6",
      cloud: "#8d98c8",
      tree: ["#5f8f7a", "#2f5a4b"],
      night: true,
    },
  },
  {
    id: "hera",
    god: "Hera",
    name: "Templo de Hera",
    tagline: "Rosa del amanecer",
    gift: { gold: 2, coins: 600, frame: "olimpo" },
    theme: {
      sky: ["#ffb3c7", "#fff0e8"],
      sea: ["#f5bcd0", "#fde1ea"],
      hill: ["#fbe6e4", "#efc9c6"],
      stone: ["#fff7f6", "#f3d6d6"],
      col: ["#fff9f8", "#f7dede", "#dcb3b5"],
      accent: "#ff5c8a",
      sun: "#ffd9a0",
      cloud: "#fff6f8",
      tree: ["#a6d39a", "#5d9a62"],
    },
  },
  {
    id: "zeus",
    god: "Zeus",
    name: "Templo de Zeus",
    tagline: "En lo alto del Olimpo, entre rayos",
    gift: { gold: 3, coins: 1000, frame: "rayo", badge: "zeus" },
    theme: {
      sky: ["#5b4a9e", "#b9a7e6"],
      sea: ["#7c6cc0", "#a998dc"],
      hill: ["#e9e2f7", "#c7b9e8"],
      stone: ["#fffdf2", "#e8dcb8"],
      col: ["#fffdf0", "#f2e6bf", "#cdb978"],
      accent: "#ffd60a",
      sun: "#fff3b0",
      cloud: "#e8e2fb",
      tree: ["#9ccf8c", "#4f8a59"],
      bolt: true,
    },
  },
];

/** Premio de los templos a partir del séptimo (cuando la colección vuelve a empezar). */
export const REPEAT_GIFT: TempleGift = { gold: 2, coins: 500 };

const ROMAN = ["", "", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"];

/** El templo número n (0 = el primero que terminas). */
export function templeAt(n: number): Temple & { round: number } {
  const base = TEMPLES[n % TEMPLES.length];
  const round = Math.floor(n / TEMPLES.length) + 1;
  if (round === 1) return { ...base, round };
  return { ...base, name: `${base.name} ${ROMAN[round] ?? round}`, gift: REPEAT_GIFT, round };
}

/** «1 sobre dorado + 300 monedas + marco Mármol». */
export function templeGiftText(g: TempleGift, names: { frame?: string; badge?: string } = {}) {
  const out = [g.gold === 1 ? "1 sobre dorado" : `${g.gold} sobres dorados`, `${g.coins} monedas`];
  if (g.frame) out.push(names.frame ?? "un marco exclusivo");
  if (g.badge) out.push(names.badge ?? "una insignia exclusiva");
  return out.join(" + ");
}
