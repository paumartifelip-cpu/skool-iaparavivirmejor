/**
 * «Mi Once»: tu equipo de fútbol hecho con tus cromos (lo usan el servidor y el navegador).
 *
 * - Cada cromo es un jugador. Su valoración sale de su rareza, su nivel y si es holográfico.
 * - Cada familia (estantería de cursos) juega en una línea: portería, defensa, medio o delantera.
 *   Fuera de su línea rinde menos.
 * - Química: jugar en su línea y junto a cromos de su misma familia.
 * - Forma: las lecciones que completas esta semana. El que aprende, juega más fuerte.
 * - Los huecos sin cromo los cubre un canterano.
 */

export type Line = "POR" | "DEF" | "MED" | "DEL";

export const LINE_NAMES: Record<Line, string> = { POR: "Portero", DEF: "Defensa", MED: "Medio", DEL: "Delantero" };

/** En qué línea juega cada familia de cursos. */
export const SHELF_LINE: Record<string, Line> = {
  "El camino": "POR",
  "Automatiza tu negocio": "DEF",
  "El universo Google": "DEF",
  "Vive mejor": "DEF",
  "ChatGPT, Claude y compañía": "MED",
  "Crea como un estudio entero": "MED",
  "En directo y en comunidad": "MED",
  "Novedades de la IA": "MED",
  "Vender y cobrar": "DEL",
  "Dinero, impuestos y libertad": "DEL",
};
export const lineOf = (shelf: string | null): Line => (shelf && SHELF_LINE[shelf]) || "MED";

export type Slot = { line: Line; x: number; y: number };

const row = (line: Line, y: number, xs: number[]): Slot[] => xs.map((x) => ({ line, x, y }));

/** Formaciones: posición de cada hueco en el campo (en %, atacando hacia arriba). */
export const FORMATIONS = {
  "4-3-3": [
    ...row("POR", 89, [50]),
    ...row("DEF", 70, [14, 38, 62, 86]),
    ...row("MED", 47, [26, 50, 74]),
    ...row("DEL", 21, [20, 50, 80]),
  ],
  "4-4-2": [
    ...row("POR", 89, [50]),
    ...row("DEF", 70, [14, 38, 62, 86]),
    ...row("MED", 46, [14, 38, 62, 86]),
    ...row("DEL", 21, [34, 66]),
  ],
  "3-5-2": [
    ...row("POR", 89, [50]),
    ...row("DEF", 71, [24, 50, 76]),
    ...row("MED", 47, [10, 30, 50, 70, 90]),
    ...row("DEL", 21, [34, 66]),
  ],
  "5-3-2": [
    ...row("POR", 89, [50]),
    ...row("DEF", 69, [8, 29, 50, 71, 92]),
    ...row("MED", 46, [26, 50, 74]),
    ...row("DEL", 21, [34, 66]),
  ],
} satisfies Record<string, Slot[]>;
export type Formation = keyof typeof FORMATIONS;
export const FORMATION_IDS = Object.keys(FORMATIONS) as Formation[];
export const isFormation = (f: unknown): f is Formation => typeof f === "string" && Object.hasOwn(FORMATIONS, f);

export const XI = 11;
export const CANTERANO = { name: "Canterano", rating: 45, image: "/seed/once/canterano.jpg" };
export const OFF_LINE = 8; // lo que pierde un jugador fuera de su línea

const BASE: Record<string, number> = { comun: 60, plata: 68, oro: 76 };

/** Valoración de un cromo como jugador (60–92). */
export const cardRating = (rarity: string, level: number, holo: boolean) => (BASE[rarity] ?? 60) + (level - 1) * 3 + (holo ? 4 : 0);

export type Player = { id: string; name: string; image: string | null; rarity: string; level: number; holo: boolean; shelf: string | null; line: Line; rating: number };

export type Placed = { slot: Slot; player: Player | null; rating: number; chem: number; inLine: boolean };

/** Cómo rinde cada jugador en su hueco, con su química (0–3). */
export function placeTeam(formation: Formation, slots: (Player | null)[]): Placed[] {
  const shape = FORMATIONS[formation];
  const fam = new Map<string, number>();
  for (const p of slots) if (p?.shelf) fam.set(p.shelf, (fam.get(p.shelf) ?? 0) + 1);
  return shape.map((slot, i) => {
    const p = slots[i] ?? null;
    if (!p) return { slot, player: null, rating: CANTERANO.rating, chem: 0, inLine: true };
    const inLine = p.line === slot.line;
    const f = p.shelf ? fam.get(p.shelf) ?? 1 : 1;
    const chem = Math.min(3, (inLine ? 1 : 0) + (f >= 3 ? 2 : f >= 2 ? 1 : 0));
    return { slot, player: p, rating: p.rating - (inLine ? 0 : OFF_LINE), chem, inLine };
  });
}

/** Forma según las lecciones completadas esta semana. */
export function formOf(lessons: number) {
  if (lessons >= 6) return { bonus: 6, label: "Imparable", emoji: "🔥", lessons, next: null };
  if (lessons >= 3) return { bonus: 4, label: "En racha", emoji: "⚡", lessons, next: 6 };
  if (lessons >= 1) return { bonus: 2, label: "En forma", emoji: "💪", lessons, next: 3 };
  return { bonus: 0, label: "Sin entrenar", emoji: "😴", lessons, next: 1 };
}
export type Form = ReturnType<typeof formOf>;

/** Media, química y fuerza del equipo. */
export function teamStats(placed: Placed[], form: Form) {
  const media = Math.round(placed.reduce((n, p) => n + p.rating, 0) / XI);
  const chem = placed.reduce((n, p) => n + p.chem, 0);
  const chemBonus = Math.round((chem / (XI * 3)) * 6);
  return { media, chem, chemBonus, strength: media + chemBonus + form.bonus };
}

/** El mejor once posible con los cromos que tienes (cada uno en su línea si se puede). */
export function autoLineup(formation: Formation, players: Player[]): (Player | null)[] {
  const shape = FORMATIONS[formation];
  const left = [...players].sort((a, b) => b.rating - a.rating);
  const out: (Player | null)[] = shape.map(() => null);
  // Primero, cada hueco con el mejor de su línea
  shape.forEach((s, i) => {
    const k = left.findIndex((p) => p.line === s.line);
    if (k >= 0) out[i] = left.splice(k, 1)[0];
  });
  // Después, los huecos que quedan con el mejor que sobre (si rinde más que un canterano)
  shape.forEach((_, i) => {
    if (out[i] || !left.length) return;
    if (left[0].rating - OFF_LINE > CANTERANO.rating) out[i] = left.shift()!;
  });
  return out;
}

// ---------- Partidos ----------

export const MATCH_COINS = { win: 12, draw: 5, loss: 2 };

/** Rivales de la escuela cuando no hay otro alumno con equipo en tu división. */
export const BOTS = [
  { id: "bot1", name: "Procrastinadores FC", crest: "/seed/once/r1.jpg" },
  { id: "bot2", name: "Real Excusas", crest: "/seed/once/r2.jpg" },
  { id: "bot3", name: "Atlético Mañana Empiezo", crest: "/seed/once/r3.jpg" },
  { id: "bot4", name: "Sporting Scroll Infinito", crest: "/seed/once/r4.jpg" },
  { id: "bot5", name: "Deportivo Lo Dejo Para Luego", crest: "/seed/once/r5.jpg" },
  { id: "bot6", name: "Inter de Notificaciones", crest: "/seed/once/r6.jpg" },
];

export type MatchEvent = { min: number; side: "me" | "rival"; who: string };
export type Match = {
  day: string;
  rival: { name: string; crest: string | null; user: boolean };
  me: number;
  them: number;
  gf: number;
  ga: number;
  events: MatchEvent[];
  coins: number;
};

export const resultOf = (m: { gf: number; ga: number }) => (m.gf > m.ga ? "win" : m.gf < m.ga ? "loss" : "draw");
