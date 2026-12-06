/**
 * Retos de plantilla: entregas copias repetidas de tus cromos y te llevas un premio.
 * Así las copias que te sobran sirven para algo. Se usa en el servidor y en el navegador.
 */

export type SbcReward =
  | { kind: "coins"; amount: number; label: string }
  | { kind: "pack"; pack: "normal" | "grande"; label: string }
  | { kind: "design"; design: "coleccionista"; label: string };

export type Sbc = {
  id: string;
  emoji: string;
  name: string;
  text: string;
  copies: number; // copias que hay que entregar en total
  rarity?: "plata" | "oro"; // todas de esa rareza o mejor
  families?: number; // de al menos N familias distintas
  distinct?: number; // de al menos N cromos distintos
  reward: SbcReward;
  repeat: "week" | "once";
  bg: string;
};

export const SBCS: Sbc[] = [
  {
    id: "repes",
    emoji: "🧹",
    name: "Limpieza de repes",
    text: "Entrega 5 copias que te sobren, de cualquier personaje.",
    copies: 5,
    reward: { kind: "coins", amount: 60, label: "60 monedas" },
    repeat: "week",
    bg: "linear-gradient(160deg,#0a84ff,#0b2a6b)",
  },
  {
    id: "familias",
    emoji: "🧩",
    name: "Mezcla de familias",
    text: "Entrega 4 copias de personajes de al menos 3 familias distintas.",
    copies: 4,
    families: 3,
    reward: { kind: "coins", amount: 100, label: "100 monedas" },
    repeat: "week",
    bg: "linear-gradient(160deg,#5b2be0,#1c0b4f)",
  },
  {
    id: "plata",
    emoji: "🥈",
    name: "Plata pura",
    text: "Entrega 3 copias de personajes de plata o de oro.",
    copies: 3,
    rarity: "plata",
    reward: { kind: "pack", pack: "normal", label: "Sobre normal" },
    repeat: "week",
    bg: "linear-gradient(160deg,#9aa4b0,#3a4350)",
  },
  {
    id: "oro",
    emoji: "🥇",
    name: "Toque de oro",
    text: "Entrega 2 copias de personajes de oro.",
    copies: 2,
    rarity: "oro",
    reward: { kind: "pack", pack: "grande", label: "Sobre grande" },
    repeat: "week",
    bg: "linear-gradient(160deg,#f5cf4a,#9a6a00)",
  },
  {
    id: "coleccionista",
    emoji: "🏆",
    name: "El gran coleccionista",
    text: "Entrega 10 copias de al menos 5 personajes distintos. Solo una vez: es para siempre.",
    copies: 10,
    distinct: 5,
    reward: { kind: "design", design: "coleccionista", label: "Carta «Coleccionista»" },
    repeat: "once",
    bg: "linear-gradient(160deg,#18c98a,#04362a)",
  },
];

const RANK: Record<string, number> = { comun: 0, plata: 1, oro: 2 };

export type Pick = { card_id: string; rarity: string; family: string; n: number };

/** Lo que pide el reto, con si ya lo cumples o no. */
export function sbcChecks(s: Sbc, picks: Pick[]) {
  const used = picks.filter((p) => p.n > 0);
  const total = used.reduce((a, p) => a + p.n, 0);
  const out: { text: string; ok: boolean }[] = [{ text: `${s.copies} copias (llevas ${total})`, ok: total === s.copies }];
  if (s.rarity) {
    const ok = used.length > 0 && used.every((p) => (RANK[p.rarity] ?? 0) >= RANK[s.rarity!]);
    out.push({ text: s.rarity === "oro" ? "Todas de oro" : "Todas de plata u oro", ok });
  }
  if (s.families) {
    const n = new Set(used.map((p) => p.family)).size;
    out.push({ text: `De ${s.families} familias distintas (llevas ${n})`, ok: n >= s.families });
  }
  if (s.distinct) {
    const n = used.length;
    out.push({ text: `De ${s.distinct} personajes distintos (llevas ${n})`, ok: n >= s.distinct });
  }
  return out;
}

/** ¿Puede este cromo entrar en el reto? (por su rareza) */
export const fitsSbc = (s: Sbc, rarity: string) => !s.rarity || (RANK[rarity] ?? 0) >= RANK[s.rarity];
