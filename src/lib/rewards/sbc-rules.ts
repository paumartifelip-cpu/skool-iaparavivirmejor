/**
 * Puzles de personajes repetidos: cuando te salen copias repetidas de personajes del juego en sobres,
 * se guardan en tu montón de repetidas y aquí puedes intercambiarlas por monedas o sobres.
 * (Los cromos del álbum son únicos por curso y no participan aquí.)
 */

export type SbcReward = {
  coins?: number;
  packs?: number;
  gold?: number;
  /** Sobres plateados: Plata seguro (o Oro). */
  silver?: number;
  label: string;
};

export type Sbc = {
  id: string;
  emoji: string;
  name: string;
  text: string;
  /** Total de copias repetidas de personajes del juego que hay que entregar. */
  copies: number;
  /** Todas las copias deben ser de esta forma o mejor. */
  rarity?: "plata" | "oro";
  /** De al menos N tipos de habilidad distintos (Atacar, Defender, Partida, Premios, Pique). */
  kinds?: number;
  /** De al menos N personajes distintos. */
  distinct?: number;
  reward: SbcReward;
  /** week: una vez por semana · once: una sola vez · always: cuantas veces quieras (las fusiones). */
  repeat: "week" | "once" | "always";
  bg: string;
};

export const SBCS: Sbc[] = [
  // Fusiones: las repetidas te acercan a un personaje mejor. Cuantas veces quieras.
  {
    id: "fusion-plata",
    emoji: "🥈",
    name: "Fusión de Plata",
    text: "Junta 5 copias repetidas y fusiónalas en 1 personaje de Plata (a veces sale Oro). Cuantas veces quieras.",
    copies: 5,
    reward: { silver: 1, label: "1 sobre plateado (Plata seguro)" },
    repeat: "always",
    bg: "linear-gradient(160deg,#94a3b8,#1e293b)",
  },
  {
    id: "fusion-oro",
    emoji: "🥇",
    name: "Fusión de Oro",
    text: "Junta 3 copias repetidas de Plata u Oro y fusiónalas en 1 personaje de Oro. Cuantas veces quieras.",
    copies: 3,
    rarity: "plata",
    reward: { gold: 1, label: "1 sobre dorado (Oro seguro)" },
    repeat: "always",
    bg: "linear-gradient(160deg,#f59e0b,#92400e)",
  },
  {
    id: "repes",
    emoji: "🧹",
    name: "Limpieza de repes",
    text: "Entrega 3 copias repetidas de cualquier personaje del juego.",
    copies: 3,
    reward: { coins: 60, label: "60 monedas" },
    repeat: "week",
    bg: "linear-gradient(160deg,#0a84ff,#0b2a6b)",
  },
  {
    id: "tipos",
    emoji: "🧩",
    name: "Escuadrón variado",
    text: "Entrega 4 copias de al menos 3 tipos de habilidad distintos (Atacar, Defender, Partida, Premios o Pique).",
    copies: 4,
    kinds: 3,
    reward: { packs: 1, label: "1 sobre" },
    repeat: "week",
    bg: "linear-gradient(160deg,#7c3aed,#2e1065)",
  },
  {
    id: "trio",
    emoji: "⚔️",
    name: "Trío distinto",
    text: "Entrega 3 copias de 3 personajes diferentes.",
    copies: 3,
    distinct: 3,
    reward: { coins: 100, label: "100 monedas" },
    repeat: "week",
    bg: "linear-gradient(160deg,#f97316,#9a3412)",
  },
  {
    id: "coleccionista",
    emoji: "🏆",
    name: "El gran coleccionista",
    text: "Entrega 10 copias de al menos 5 personajes distintos. Solo una vez: es para siempre.",
    copies: 10,
    distinct: 5,
    reward: { gold: 1, coins: 250, label: "1 sobre dorado + 250 monedas" },
    repeat: "once",
    bg: "linear-gradient(160deg,#10b981,#064e3b)",
  },
];

const RANK: Record<string, number> = { comun: 0, plata: 1, oro: 2 };

export type Pick = { card_id: string; rarity: string; family: string; n: number };

/** Lo que pide el puzle, con si ya lo cumples o no. */
export function sbcChecks(s: Sbc, picks: Pick[]) {
  const used = picks.filter((p) => p.n > 0);
  const total = used.reduce((a, p) => a + p.n, 0);
  const out: { text: string; ok: boolean }[] = [{ text: `${s.copies} copias repetidas (llevas ${total})`, ok: total === s.copies }];
  if (s.rarity) {
    const ok = used.length > 0 && used.every((p) => (RANK[p.rarity] ?? 0) >= RANK[s.rarity!]);
    out.push({ text: s.rarity === "oro" ? "Todas de Oro" : "Todas de Plata u Oro", ok });
  }
  if (s.kinds) {
    const n = new Set(used.map((p) => p.family)).size;
    out.push({ text: `De ${s.kinds} tipos de habilidad distintos (llevas ${n})`, ok: n >= s.kinds });
  }
  if (s.distinct) {
    const n = used.length;
    out.push({ text: `De ${s.distinct} personajes distintos (llevas ${n})`, ok: n >= s.distinct });
  }
  return out;
}

/** ¿Puede este personaje entrar en el puzle? (por su forma/rareza) */
export const fitsSbc = (s: Sbc, rarity: string) => !s.rarity || (RANK[rarity] ?? 0) >= RANK[s.rarity];
