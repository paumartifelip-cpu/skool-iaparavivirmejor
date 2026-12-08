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
/**
 * Todo el mundo está en juego, pero cuántas victorias pide cada país depende de cuánta gente juega.
 * Con 40 o más jugadores activos (han jugado en los últimos 7 días), cada país pide lo de la tabla.
 * Con menos, pide menos (como poco un 10 %, y nunca menos de 1 victoria): con pocos alumnos el mapa se llena igual.
 */
export const FULL_PLAYERS = 40;
export const worldScale = (active: number) => Math.min(1, Math.max(0.1, active / FULL_PLAYERS));
/** Victorias que pide un país: según su tamaño, ×3 en España y Latinoamérica, y según cuánta gente juega. */
export const maxDef = (id: string, tier: number, scale = 1) => Math.max(1, Math.round(MAX_DEF[tier] * (HOME.has(id) ? HOME_X : 1) * scale));
/** Al conquistar, el país empieza con la mitad (hacia arriba). */
export const startDefense = (id: string, tier: number, scale = 1) => Math.ceil(maxDef(id, tier, scale) / 2);

export const ATTACKS_PER_DAY = 3;
// ---------- Tienda ----------
/**
 * Comprar un personaje que no tienes: funciona desde el primer momento.
 * Precios en escalera: de muy baratos (15) a carísimos (100.000); cada escalón vale más del doble.
 * Los comunes van de 15 a 500, los de plata de 250 a 6.000 y los de oro de 15.000 a 100.000.
 */
export const PRICE_LADDER = [15, 30, 60, 120, 250, 500, 1000, 2500, 6000, 15000, 40000, 100000];
export const LADDER_BY_RARITY: Record<string, [number, number]> = { comun: [0, 5], plata: [4, 8], oro: [9, 11] };
/** Las estanterías de la tienda, por precio. */
export const PRICE_BANDS = [
  { id: "baratos", title: "🌱 Para empezar", max: 100 },
  { id: "medios", title: "⭐ Para cuando ya ganas más", max: 1000 },
  { id: "caros", title: "💎 Caros", max: 10000 },
  { id: "carisimos", title: "👑 Carísimos", max: Infinity },
] as const;
/** Ofertas del día: 3 personajes con descuento, iguales para todos. */
export const DEALS = 3;
export const DEAL_OFF = 0.4;
export const BIG_PACK = { n: 5, price: 250 };
export const GOLD_PACK_PRICE = 450;
export const EXTRA_ATTACK_PRICE = 40;
export const MAX_EXTRA_BUY = 2;

// ---------- Ciudades ----------
/**
 * Cuando tu equipo conquista un país, puedes comprar sus ciudades (1 o 2 por país, vm-city-names.ts).
 * Cada ciudad te da monedas cada día mientras el país sea de tu equipo. Se guardan hasta 3 días: ven a recogerlas.
 * Precio según el tamaño del país (1 pequeño … 5 enorme); la segunda ciudad cuesta y da un 30 % menos.
 */
const CITY_BASE = [0, 60, 120, 250, 500, 1000];
export const cityPrice = (tier: number, index: number) => Math.round((CITY_BASE[tier] * (index ? 0.7 : 1)) / 10) * 10;
/** Lo que da al día: un extra pequeño (la más grande, 10 al día; jugar da más). Se paga sola en unos 100 días. */
export const cityCoins = (tier: number, index: number) => Math.max(1, Math.round(cityPrice(tier, index) / 100));
export const CITY_MAX_DAYS = 3;
export const MAX_OPEN_RETOS = 5;
export const QUESTIONS = 5;
export const QUESTION_MS = 20_000;
/** Lo más que puede dar Reloj (para cerrar a tiempo las defensas a medias). */
export const MAX_EXTRA_MS = 10_000;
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
/** Premios base del juego. Se multiplican por tu camino (prizeMult): al principio poquitas monedas, luego cada vez más. */
export const PRIZE = { win: 2, lose: 1, conquer: 5 };

// ---------- Tu pasaporte: niveles del 01 al 100 (docs/juego-vuelta-al-mundo.md, 9.5) ----------
/** Experiencia: 10 por lección, 3 por victoria, 1 por partida jugada y 2 por cada día que entras. */
export const XP = { lesson: 10, win: 3, played: 1, day: 2 };
/** El nivel más alto. Nadie pasa de aquí. */
export const LEVEL_MAX = 100;
/**
 * Lo que cuesta pasar del nivel L al L+1: los dos primeros, muy poco (se sube el primer día);
 * después, cada nivel un 4,5 % más que el anterior. Un alumno normal (4 lecciones por semana y algunas partidas)
 * llega a un nivel cercano al 50 en un año; el 100 es para los más constantes, tras varios años.
 */
export const levelCost = (L: number) => (L <= 1 ? 10 : L === 2 ? 15 : Math.round(20 * Math.pow(1.045, L - 1)));
const LEVEL_XP: number[] = [0, 0];
for (let L = 2; L <= LEVEL_MAX; L++) LEVEL_XP[L] = LEVEL_XP[L - 1] + levelCost(L - 1);
/** XP que hace falta para estar en el nivel L (el 1 es 0). */
export const levelXp = (L: number) => LEVEL_XP[Math.max(1, Math.min(LEVEL_MAX, L))];
/** Tu nivel (de 1 a 100) con esa XP. */
export function levelOf(xp: number) {
  let L = 1;
  while (L < LEVEL_MAX && LEVEL_XP[L + 1] <= xp) L++;
  return L;
}
/** «07», «42», «100». */
export const levelLabel = (L: number) => `Nivel ${String(L).padStart(2, "0")}`;

/**
 * Bajar de nivel: si pasas DECAY_IDLE_DAYS sin hacer ninguna lección, cada semana bajas un nivel
 * (nunca por debajo del 1). Los premios ya recogidos no se pierden. Aprender un día lo para.
 */
export const LEVEL_IDLE_DAYS = 14;
/** A partir de cuántos días sin aprender se avisa antes de bajar. */
export const LEVEL_WARN_DAYS = 10;

// Compatibilidad: el resto del código habla de «rango» (0 = nivel 1).
export const rankFor = (xp: number) => levelOf(xp) - 1;
export const rankXp = (r: number) => levelXp(r + 1);
/** Cada nivel multiplica tus premios del juego por 1,033 (nivel 25: ×2,2; nivel 50: ×5; nivel 100: ×25). */
export const RANK_GROWTH = 1.033;
export const prizeMult = (rank: number) => Math.pow(RANK_GROWTH, Math.max(0, rank));
export const scaled = (base: number, rank: number) => Math.max(1, Math.round(base * prizeMult(rank)));
/** El color del nivel cambia cada 20 niveles. */
export const LEVEL_BANDS = [
  { min: 1, name: "Nivel", emoji: "🧭", color: "#c47a3a" },
  { min: 20, name: "Nivel", emoji: "✈️", color: "#aeb6c2" },
  { min: 40, name: "Nivel", emoji: "🌍", color: "#e3b13b" },
  { min: 60, name: "Nivel", emoji: "🗺️", color: "#4fd1c5" },
  { min: 80, name: "Nivel", emoji: "💎", color: "#5eb0ff" },
  { min: 100, name: "Nivel", emoji: "👑", color: "#ff375f" },
];
export function rankName(r: number) {
  const L = Math.min(LEVEL_MAX, r + 1);
  const b = [...LEVEL_BANDS].reverse().find((x) => L >= x.min)!;
  return { name: b.name, emoji: b.emoji, color: b.color, label: levelLabel(L) };
}

// ---------- Los premios de cada nivel del pasaporte ----------

export type LevelPrize = { emoji: string; label: string; coins?: number; packs?: number; gold?: number; protector?: number; frame?: string };

/** Marcos de foto que se ganan subiendo de nivel (nivel que los da). */
export const LEVEL_FRAMES: Record<string, number> = { bronce: 10, plata: 20, ororosa: 30, oro: 40, neon: 50, fuego: 60, hielo: 70, diamante: 80, arcoiris: 90, galaxia: 100 };
const FRAME_AT = new Map(Object.entries(LEVEL_FRAMES).map(([f, L]) => [L, f]));
const FRAME_NAME: Record<string, string> = { bronce: "de bronce", plata: "de plata", ororosa: "oro rosa", oro: "de oro", neon: "neón", fuego: "de fuego", hielo: "de hielo", diamante: "diamante", arcoiris: "arcoíris", galaxia: "galaxia" };

/**
 * Qué te da cada nivel. Siempre algo distinto, para que den ganas de subir el siguiente:
 * - cada 10: un marco de foto nuevo y sobres dorados (los grandes momentos);
 * - cada 5: sobres;
 * - acabados en 3: un protector de racha;
 * - acabados en 7: una bolsa grande de monedas;
 * - el resto: monedas, cada vez más.
 */
export function levelPrize(L: number): LevelPrize {
  if (L === 100) return { emoji: "👑", label: "Marco galaxia + 5 sobres dorados + 1.000 monedas", frame: "galaxia", gold: 5, coins: 1000 };
  if (L % 10 === 0) {
    const f = FRAME_AT.get(L)!;
    const gold = L >= 70 ? 2 : 1;
    const extra = L === 50 ? { coins: 250 } : {};
    return { emoji: "🖼️", label: `Marco ${FRAME_NAME[f]} + ${gold === 1 ? "1 sobre dorado" : `${gold} sobres dorados`}${L === 50 ? " + 250 monedas" : ""}`, frame: f, gold, ...extra };
  }
  if (L % 5 === 0) {
    const n = L < 50 ? 1 : 2;
    return { emoji: "🎁", label: n === 1 ? "1 sobre" : "2 sobres", packs: n };
  }
  if (L % 10 === 3) return { emoji: "🛡️", label: "Protector de racha", protector: 1 };
  if (L % 10 === 7) {
    const c = 40 + L * 6;
    return { emoji: "💰", label: `Bolsa grande: ${c} monedas`, coins: c };
  }
  const c = 10 + L * 3;
  return { emoji: "🪙", label: `${c} monedas`, coins: c };
}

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
  | "equipo"
  | "ladron"
  | "burla"
  | "contra"
  | "escudo"
  | "quitar"
  | "reloj"
  | "remate";

export type AbilityKind = "partida" | "atacar" | "defender" | "premios" | "pique";
type Ability = { name: string; kind: AbilityKind; values: [number, number, number]; text: (v: number) => string };

export const ABILITIES: Record<AbilityId, Ability> = {
  // En la partida: se notan mientras respondes (las que más se sienten)
  quitar: { name: "Descarte", kind: "partida", values: [1, 2, 3], text: (v) => `en cada partida puedes quitar ${v === 1 ? "una respuesta mala" : `${v} respuestas malas`}` },
  reloj: { name: "Reloj", kind: "partida", values: [5, 8, 10], text: (v) => `tienes ${v} segundos más en cada pregunta` },
  remate: { name: "Remate", kind: "partida", values: [1, 1, 2], text: (v) => `si aciertas la última pregunta, cuenta ${v === 1 ? "doble" : "triple"}` },
  golpe: { name: "Golpe", kind: "atacar", values: [1, 1, 2], text: (v) => `cada victoria tuya en el mapa cuenta como ${v + 1}` },
  doble: { name: "Doble", kind: "atacar", values: [1, 1, 2], text: (v) => `tu primera victoria del día cuenta como ${v + 1}` },
  revancha: { name: "Revancha", kind: "atacar", values: [1, 2, 2], text: (v) => `en un país que os quitaron hace poco, cada victoria cuenta como ${v + 1}` },
  vista: { name: "Vista", kind: "atacar", values: [3, 5, 10], text: (v) => `ves los ${v} países enemigos más débiles` },
  extra: { name: "Ataque extra", kind: "atacar", values: [1, 1, 2], text: (v) => `${v === 1 ? "un ataque más" : `${v} ataques más`} al día` },
  muralla: { name: "Muralla", kind: "defender", values: [1, 2, 3], text: (v) => `si ganas una defensa, para quitaros ese país harán falta ${(v === 1 ? "1 victoria más" : `${v} victorias más`)}` },
  estudio: { name: "Estudio", kind: "defender", values: [1, 2, 3], text: (v) => `cada lección tuya hace que haga falta ${(v === 1 ? "1 victoria más" : `${v} victorias más`)} para quitaros un país` },
  tiempo: { name: "Tiempo", kind: "defender", values: [36, 48, 48], text: (v) => `tienes ${v} horas para defender en vez de 24` },
  vigia: { name: "Vigía", kind: "defender", values: [1, 1, 1], text: () => `puedes rescatar las defensas de tu equipo desde el principio` },
  salvavidas: { name: "Salvavidas", kind: "defender", values: [1, 1, 2], text: (v) => `${v === 1 ? "un protector" : `${v} protectores`} de racha cada semana` },
  botin: { name: "Botín", kind: "premios", values: [2, 4, 6], text: (v) => `+${v} monedas por victoria` },
  suerte: { name: "Suerte", kind: "premios", values: [10, 20, 30], text: (v) => `sobres mejores (+${v} %)` },
  equipo: { name: "Equipo", kind: "premios", values: [1, 1, 2], text: (v) => `cuando ganas, tus compañeros que han jugado hoy reciben +${v} monedas` },
  // De pique: se notan en el otro equipo
  ladron: { name: "Ladrón", kind: "pique", values: [3, 5, 8], text: (v) => `cuando ganas un reto, le robas ${v} monedas a quien tenía que defender` },
  burla: { name: "Burla", kind: "pique", values: [3, 5, 8], text: (v) => `cuando ganas un reto, +${v} monedas y todo el otro equipo recibe tu burla` },
  contra: { name: "Contraataque", kind: "pique", values: [1, 1, 2], text: (v) => `si ganas una defensa, ${v === 1 ? "un ataque más" : `${v} ataques más`} ese día para devolverla` },
  escudo: { name: "Escudo", kind: "defender", values: [6, 12, 24], text: (v) => `si ganas una defensa, nadie puede retar ese país durante ${v} h` },
};
/** Personajes con una habilidad propia (manda sobre la de su familia). */
export const CARD_ABILITY: Record<string, AbilityId> = {
  "136d2dacd4e445a5": "ladron", // Ladrón Honrado
  eabc83dff8194abf: "burla", // Don Modesto
  "12889056bdd74753": "contra", // Agente Doble
  b8063b8675b446b2: "escudo", // Rey Baúl
};
export const isAbility = (a: unknown): a is AbilityId => typeof a === "string" && a in ABILITIES;

/** Valor de una habilidad según el nivel del personaje (1-2 / 3-4 / 5). */
export const abilityValue = (a: AbilityId, level: number) => ABILITIES[a].values[level >= 5 ? 2 : level >= 3 ? 1 : 0];
export const abilityText = (a: AbilityId, level: number) => ABILITIES[a].text(abilityValue(a, level));

/** Habilidad de los personajes de curso: la pone la familia (estantería) del curso (5.3). */
export const SHELF_ABILITY: Record<string, AbilityId> = {
  "Vender y cobrar": "golpe",
  "Crea como un estudio entero": "remate",
  "Novedades de la IA": "quitar",
  "Dinero, impuestos y libertad": "botin",
  "Automatiza tu negocio": "muralla",
  "El universo Google": "estudio",
  "ChatGPT, Claude y compañía": "reloj",
  "El camino": "salvavidas",
  "Vive mejor": "suerte",
  "En directo y en comunidad": "equipo",
};

export const FIVE = 5;

/** Colores del tipo de habilidad. */
export const KIND_COLOR = { partida: "#bf5af2", atacar: "#30d158", defender: "#3b8bff", premios: "#ff9f0a", pique: "#ff375f" } as const;
export const KIND_NAME = { partida: "En la partida", atacar: "Atacar", defender: "Defender", premios: "Premios", pique: "Pique" } as const;

// ---------- La escalera de cada personaje: Normal → Oro → Icono ----------
/**
 * Lo único que hay que mirar de un personaje. Va con su nivel (1-2 Normal, 3-4 Oro, 5 Icono).
 * Sube a Oro aprobando todos los tests de su curso (o con copias); a Icono, con copias o con mucha suerte en un sobre.
 */
export const STAGES = [
  { name: "Normal", emoji: "", color: "#ffffff" },
  { name: "Oro", emoji: "✨", color: "#ffd60a" },
  { name: "Icono", emoji: "👑", color: "#bf5af2" },
] as const;
export const stageOf = (level: number) => (level >= 5 ? 2 : level >= 3 ? 1 : 0);
export const stageLabel = (level: number) => {
  const s = STAGES[stageOf(level)];
  return s.emoji ? `${s.emoji} ${s.name}` : s.name;
};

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
  personajes: { emoji: "🃏", title: "¡Tus personajes!", text: "Cada personaje tiene una habilidad que te ayuda en el mapa. Aquí los guardas y abres tus sobres." },
  social: { emoji: "🤝", title: "¡Juega con tu equipo!", text: "Regala repetidos a tus compañeros y haz racha con uno de ellos." },
};
