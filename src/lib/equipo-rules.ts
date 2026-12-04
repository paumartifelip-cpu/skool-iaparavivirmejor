/**
 * «Tu Equipo»: tus 5 cromos compiten cada día contra el equipo de otro alumno (lo usan el servidor y el navegador).
 *
 * - Cada cromo tiene un rol según su familia de cursos: Estratega, Creativo, Vendedor, Constructor o Conector.
 * - Su valoración sale de su rareza, su nivel y si es holográfico.
 * - Cada día hay una competición distinta, y en ella un rol rinde más: conviene cambiar a tus 5.
 * - Química: cromos de la misma familia juntos.
 * - Forma: las lecciones que completas esta semana. El que aprende, compite más fuerte.
 * - Los huecos sin cromo los cubre un becario.
 */

export type Role = "estratega" | "creativo" | "vendedor" | "constructor" | "conector";

export const ROLES: Record<Role, { name: string; plural: string; emoji: string; icon: string; color: string; acts: string[] }> = {
  estratega: {
    name: "Estratega",
    plural: "estrategas",
    emoji: "🧭",
    icon: "/seed/equipo/rol-estratega.jpg",
    color: "#8b5cf6",
    acts: ["traza el plan perfecto", "ve venir la jugada", "pone el foco donde toca", "simplifica el problema"],
  },
  creativo: {
    name: "Creativo",
    plural: "creativos",
    emoji: "🎨",
    icon: "/seed/equipo/rol-creativo.jpg",
    color: "#ff375f",
    acts: ["presenta una idea brillante", "monta un vídeo que engancha", "diseña algo precioso", "le da la vuelta a la idea"],
  },
  vendedor: {
    name: "Vendedor",
    plural: "vendedores",
    emoji: "💼",
    icon: "/seed/equipo/rol-vendedor.jpg",
    color: "#ffb340",
    acts: ["cierra una venta", "convence al jurado", "hace un pitch de cine", "sube el precio y se lo pagan"],
  },
  constructor: {
    name: "Constructor",
    plural: "constructores",
    emoji: "🛠️",
    icon: "/seed/equipo/rol-constructor.jpg",
    color: "#00c2a8",
    acts: ["monta una automatización", "lanza un agente en 5 minutos", "conecta todo sin código", "arregla el fallo a tiempo"],
  },
  conector: {
    name: "Conector",
    plural: "conectores",
    emoji: "🤝",
    icon: "/seed/equipo/rol-conector.jpg",
    color: "#34c759",
    acts: ["consigue un contacto clave", "llena la sala", "junta a las personas justas", "hace que todos le sigan"],
  },
};
export const ROLE_IDS = Object.keys(ROLES) as Role[];

/** El rol de cada familia de cursos. */
export const SHELF_ROLE: Record<string, Role> = {
  "El camino": "estratega",
  "Vive mejor": "estratega",
  "Crea como un estudio entero": "creativo",
  "Novedades de la IA": "creativo",
  "Vender y cobrar": "vendedor",
  "Dinero, impuestos y libertad": "vendedor",
  "Automatiza tu negocio": "constructor",
  "El universo Google": "constructor",
  "ChatGPT, Claude y compañía": "constructor",
  "En directo y en comunidad": "conector",
};
export const roleOf = (shelf: string | null): Role => (shelf && SHELF_ROLE[shelf]) || "conector";

export const TEAM = 5;
export const BECARIO = { name: "Becario", rating: 45, image: "/seed/equipo/becario.jpg", act: "hace lo que puede" };

const BASE: Record<string, number> = { comun: 60, plata: 68, oro: 76 };

/** Valoración de un cromo (60–92). */
export const cardRating = (rarity: string, level: number, holo: boolean) => (BASE[rarity] ?? 60) + (level - 1) * 3 + (holo ? 4 : 0);

export type Player = { id: string; name: string; image: string | null; rarity: string; level: number; holo: boolean; shelf: string | null; role: Role; rating: number };

// ---------- La competición de cada día ----------

export const ROLE_BOOST = 10;

/** Una competición por día de la semana (0 = domingo). En la de hoy, un rol rinde +10. */
export const COMPETITIONS = [
  { day: 0, name: "Gran final del domingo", emoji: "🏆", role: null, text: "Sin favoritos: cuenta el equipo entero. Premio doble." },
  { day: 1, name: "Hackathon", emoji: "💻", role: "constructor", text: "Gana quien construye más rápido." },
  { day: 2, name: "Concurso de pitch", emoji: "🎤", role: "vendedor", text: "Gana quien mejor vende su idea." },
  { day: 3, name: "Festival creativo", emoji: "🎬", role: "creativo", text: "Gana la idea más original." },
  { day: 4, name: "Torneo de estrategia", emoji: "♟️", role: "estratega", text: "Gana quien mejor planifica." },
  { day: 5, name: "Noche de networking", emoji: "🥂", role: "conector", text: "Gana quien conecta con más gente." },
  { day: 6, name: "Feria de emprendedores", emoji: "🎪", role: "vendedor", text: "Gana quien más vende en su puesto." },
] as const satisfies readonly { day: number; name: string; emoji: string; role: Role | null; text: string }[];
export type Competition = (typeof COMPETITIONS)[number];

/** La competición de un día (AAAA-MM-DD, día de España). */
export const competitionOn = (day: string) => COMPETITIONS[new Date(`${day}T12:00:00Z`).getUTCDay()];

export type Placed = { player: Player | null; base: number; boost: number; chem: number; rating: number };

/** Cómo rinde cada miembro del equipo en la competición de hoy, con su química (0–2). */
export function placeTeam(slots: (Player | null)[], comp: Competition): Placed[] {
  const fam = new Map<string, number>();
  for (const p of slots) if (p?.shelf) fam.set(p.shelf, (fam.get(p.shelf) ?? 0) + 1);
  return Array.from({ length: TEAM }, (_, i) => {
    const p = slots[i] ?? null;
    if (!p) return { player: null, base: BECARIO.rating, boost: 0, chem: 0, rating: BECARIO.rating };
    const f = p.shelf ? fam.get(p.shelf) ?? 1 : 1;
    const chem = f >= 3 ? 2 : f >= 2 ? 1 : 0;
    const boost = comp.role === p.role ? ROLE_BOOST : 0;
    return { player: p, base: p.rating, boost, chem, rating: p.rating + boost };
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
export const nextFormBonus = (f: Form) => (f.next === 1 ? 2 : f.next === 3 ? 4 : 6);

/** Media, química y fuerza del equipo hoy. */
export function teamStats(placed: Placed[], form: Form) {
  const media = Math.round(placed.reduce((n, p) => n + p.rating, 0) / TEAM);
  const chem = placed.reduce((n, p) => n + p.chem, 0);
  const chemBonus = Math.round((chem / (TEAM * 2)) * 5);
  return { media, chem, chemBonus, strength: media + chemBonus + form.bonus };
}

/** El mejor equipo para la competición de hoy con los cromos que tienes. */
export function autoTeam(players: Player[], comp: Competition): (Player | null)[] {
  const score = (p: Player) => p.rating + (comp.role === p.role ? ROLE_BOOST : 0);
  const best = [...players].sort((a, b) => score(b) - score(a)).slice(0, TEAM);
  return Array.from({ length: TEAM }, (_, i) => best[i] ?? null);
}

// ---------- Duelos ----------

export const DUEL_COINS = { win: 12, draw: 5, loss: 2 };

/** Equipos de la escuela, para cuando no hay otro alumno con equipo en tu división. */
export const BOTS = [
  { name: "Procrastinadores FC", crest: "/seed/equipo/r1.jpg", acts: ["lo deja para mañana", "se echa la siesta", "pone una serie «solo un capítulo»"] },
  { name: "Real Excusas", crest: "/seed/equipo/r2.jpg", acts: ["pone una excusa", "dice que no le ha llegado el correo", "culpa al wifi"] },
  { name: "Atlético Mañana Empiezo", crest: "/seed/equipo/r3.jpg", acts: ["promete empezar el lunes", "pospone la alarma", "hace una lista de listas"] },
  { name: "Sporting Scroll Infinito", crest: "/seed/equipo/r4.jpg", acts: ["se pierde en el móvil", "mira un vídeo más", "se distrae con un meme"] },
  { name: "Deportivo Lo Dejo Para Luego", crest: "/seed/equipo/r5.jpg", acts: ["va despacito pero va", "tacha una tarea", "apunta una idea"] },
  { name: "Inter de Notificaciones", crest: "/seed/equipo/r6.jpg", acts: ["contesta 40 mensajes", "abre todas las pestañas", "silencia un grupo… y vuelve"] },
];

export type Round = { n: number; me: { name: string; image: string | null; pts: number; text: string }; rival: { name: string; image: string | null; pts: number; text: string } };
export type Duel = {
  day: string;
  comp: string;
  rival: { name: string; crest: string | null; user: boolean };
  me: number;
  them: number;
  gf: number;
  ga: number;
  rounds: Round[];
  coins: number;
};

export const resultOf = (m: { gf: number; ga: number }) => (m.gf > m.ga ? "win" : m.gf < m.ga ? "loss" : "draw");
/** Cómo se dice el resultado: sin marcadores, que no es un partido. */
export const RESULT_TEXT = { win: "Has ganado", draw: "Empate", loss: "Esta vez no" } as const;
export const roundWinner = (r: Round) => (r.me.pts > r.rival.pts ? "me" : r.me.pts < r.rival.pts ? "rival" : "tie");
