/**
 * «La vuelta al mundo»: las reglas en números (las usan el servidor y el navegador).
 * Manda docs/juego-vuelta-al-mundo.md: si algo cambia aquí, se cambia antes allí.
 */

export type TeamId = "azul" | "rojo" | "verde" | "amarillo";

export const TEAMS: Record<TeamId, { name: string; emoji: string; color: string; soft: string; capital: string }> = {
  azul: { name: "Azul", emoji: "🔵", color: "#3b8bff", soft: "rgba(59,139,255,.18)", capital: "IS" },
  rojo: { name: "Rojo", emoji: "🔴", color: "#ff453a", soft: "rgba(255,69,58,.18)", capital: "PA" },
  verde: { name: "Verde", emoji: "🟢", color: "#30d158", soft: "rgba(48,209,88,.18)", capital: "TN" },
  amarillo: { name: "Amarillo", emoji: "🟡", color: "#ffd60a", soft: "rgba(255,214,10,.18)", capital: "LK" },
};
export const TEAM_IDS = Object.keys(TEAMS) as TeamId[];
export const isTeam = (t: unknown): t is TeamId => typeof t === "string" && t in TEAMS;
/** Ya no hay capitales: todos los países se pueden conquistar. (`capital` de cada equipo solo sirve para que el mapa empiece mirando ahí.) */
export const CAPITALS = new Set<string>();

/** Defensa máxima según el tamaño del país (1 pequeño … 5 enorme). */
export const MAX_DEF = [0, 3, 6, 10, 16, 24];
/** España y Latinoamérica (de donde son casi todos los alumnos): defensa ×3. */
export const HOME = new Set(["ES", "MX", "GT", "BZ", "HN", "SV", "NI", "CR", "PA", "CU", "DO", "PR", "HT", "CO", "VE", "EC", "PE", "BO", "CL", "AR", "UY", "PY", "BR"]);
export const HOME_X = 3;
/** Defensa máxima de un país: según su tamaño, ×3 en España y Latinoamérica. */
export const maxDef = (id: string, tier: number) => MAX_DEF[tier] * (HOME.has(id) ? HOME_X : 1);
/** Al conquistar, el país empieza con la mitad (hacia arriba). */
export const startDefense = (id: string, tier: number) => Math.ceil(maxDef(id, tier) / 2);

export const ATTACKS_PER_DAY = 3;
export const MAX_OPEN_RETOS = 5;
export const QUESTIONS = 5;
export const QUESTION_MS = 20_000;
/** Margen por la red: lo que llegue hasta 1,5 s tarde aún cuenta. */
export const GRACE_MS = 1_500;
export const WIN_FREE = 4;
export const WIN_FREE_NEW = 3;
export const NEW_DAYS = 7;
export const DEFEND_HOURS = 24;
export const RESCUE_HOURS = 6;
export const ACTIVE_DAYS = 14;
export const MAX_PENDING_DEFENSES = 3;
export const DECAY_AFTER_DAYS = 3;
export const MAX_DAMAGE = 4;
export const REVENGE_HOURS = 48;
export const MAX_NOTICES_PER_DAY = 5;
export const MAX_GIFTS_PER_DAY = 5;

/** Puntos de una pregunta: 100 si aciertas + hasta 50 por rapidez. */
export function questionPoints(correct: boolean, ms: number) {
  if (!correct) return 0;
  const left = Math.max(0, QUESTION_MS - ms);
  return 100 + Math.round((50 * left) / QUESTION_MS);
}

/** Premios de cada partida (4.6). */
export const PRIZE = { win: 5, lose: 1, conquer: 10 };

// ---------- Habilidades (5.2) ----------

export type AbilityId =
  | "golpe"
  | "doble"
  | "revancha"
  | "vista"
  | "extra"
  | "muralla"
  | "estudio"
  | "tiempo"
  | "vigia"
  | "salvavidas"
  | "botin"
  | "suerte"
  | "equipo";

type Ability = { name: string; kind: "atacar" | "defender" | "premios"; values: [number, number, number]; text: (v: number) => string };

export const ABILITIES: Record<AbilityId, Ability> = {
  golpe: { name: "Golpe", kind: "atacar", values: [1, 1, 2], text: (v) => `tus victorias hacen +${v} de daño` },
  doble: { name: "Doble", kind: "atacar", values: [1, 1, 2], text: (v) => `tu primera victoria del día hace +${v} de daño` },
  revancha: { name: "Revancha", kind: "atacar", values: [1, 2, 2], text: (v) => `+${v} de daño contra un país que os quitaron hace poco` },
  vista: { name: "Vista", kind: "atacar", values: [3, 5, 10], text: (v) => `ves los ${v} países enemigos más débiles` },
  extra: { name: "Ataque extra", kind: "atacar", values: [1, 1, 2], text: (v) => `${v === 1 ? "un ataque más" : `${v} ataques más`} al día` },
  muralla: { name: "Muralla", kind: "defender", values: [1, 2, 3], text: (v) => `si ganas una defensa, el país gana +${v} de defensa` },
  estudio: { name: "Estudio", kind: "defender", values: [1, 2, 3], text: (v) => `cada lección tuya defiende +${v}` },
  tiempo: { name: "Tiempo", kind: "defender", values: [36, 48, 48], text: (v) => `tienes ${v} horas para defender en vez de 24` },
  vigia: { name: "Vigía", kind: "defender", values: [1, 1, 1], text: () => `puedes rescatar las defensas de tu equipo desde el principio` },
  salvavidas: { name: "Salvavidas", kind: "defender", values: [1, 1, 2], text: (v) => `${v === 1 ? "un protector" : `${v} protectores`} de racha cada semana` },
  botin: { name: "Botín", kind: "premios", values: [2, 4, 6], text: (v) => `+${v} monedas por victoria` },
  suerte: { name: "Suerte", kind: "premios", values: [10, 20, 30], text: (v) => `sobres mejores (+${v} %)` },
  equipo: { name: "Equipo", kind: "premios", values: [1, 1, 2], text: (v) => `cuando ganas, tus compañeros que han jugado hoy reciben +${v} monedas` },
};
export const isAbility = (a: unknown): a is AbilityId => typeof a === "string" && a in ABILITIES;

/** Valor de una habilidad según el nivel del personaje (1-2 / 3-4 / 5). */
export const abilityValue = (a: AbilityId, level: number) => ABILITIES[a].values[level >= 5 ? 2 : level >= 3 ? 1 : 0];
export const abilityText = (a: AbilityId, level: number) => ABILITIES[a].text(abilityValue(a, level));

/** Habilidad de los personajes de curso: la pone la familia (estantería) del curso (5.3). */
export const SHELF_ABILITY: Record<string, AbilityId> = {
  "Vender y cobrar": "golpe",
  "Crea como un estudio entero": "doble",
  "Novedades de la IA": "vista",
  "Dinero, impuestos y libertad": "botin",
  "Automatiza tu negocio": "muralla",
  "El universo Google": "estudio",
  "ChatGPT, Claude y compañía": "tiempo",
  "El camino": "salvavidas",
  "Vive mejor": "suerte",
  "En directo y en comunidad": "equipo",
};

export const FIVE = 5;

/** Colores del tipo de habilidad. */
export const KIND_COLOR = { atacar: "#30d158", defender: "#3b8bff", premios: "#ff9f0a" } as const;

// ---------- Versiones de los personajes ----------

export type Version = "normal" | "oro" | "leyenda";
export const VERSION_LEVEL: Record<Version, number> = { normal: 1, oro: 3, leyenda: 5 };
export const LEYENDA_REPEAT_COINS = 100;
export const PITY = 50;
export const SELL_PRICE: Record<string, number> = { comun: 5, plata: 15, oro: 40 };

/** Qué trae un sobre (en %): copia, monedas, oro, especial, leyenda. */
export const PACK_ODDS = { copy: 80, coins: 13, oro: 5, special: 1, leyenda: 1 };

/** Lo que se abre poco a poco (9.1). */
export type UnlockId = "libres" | "racha" | "tienda" | "retos" | "personajes" | "social";
export const UNLOCKS: Record<UnlockId, { emoji: string; title: string; text: string }> = {
  libres: { emoji: "🌍", title: "¡Bienvenido a la vuelta al mundo!", text: "Ataca países libres respondiendo 5 preguntas de los cursos." },
  racha: { emoji: "🔥", title: "¡Se abre la racha!", text: "Cada día que hagas una lección o un ataque, tu racha sube." },
  tienda: { emoji: "🛒", title: "¡Se abre la tienda!", text: "Aquí vendes repetidos y compras sobres." },
  retos: { emoji: "⚔️", title: "¡Ya puedes retar!", text: "Ataca países de otros equipos. Alguien de ese equipo tendrá 24 horas para defenderlo." },
  personajes: { emoji: "🃏", title: "¡Tus personajes!", text: "Lleva 5 personajes puestos: sus habilidades te ayudan en el mapa." },
  social: { emoji: "🤝", title: "¡Juega con tu equipo!", text: "Regala repetidos a tus compañeros y haz racha con uno de ellos." },
};
