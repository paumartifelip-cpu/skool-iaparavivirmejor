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
/**
 * Los huecos de tu equipo (solo cuentan las habilidades de los que llevas): empiezas con 1
 * y los demás se abren en partes distintas del juego, cada vez más lejos (la curva de un buen juego):
 * el 2.º el primer día, el 3.º en 1–3 semanas, el 4.º en 1–3 meses y el 5.º, solo para los más constantes,
 * en unos 5 meses jugando mucho o un año a ritmo normal. Una vez abierto, no se cierra nunca.
 * Sin límites de forma: puedes llenarlos de Oros.
 */
export type SquadSlotId = "inicio" | "partida" | "huevo" | "nivel" | "maestro";
export const SQUAD_SLOT_LEVEL = 25;
export const SQUAD_SLOT_MASTER = 50;
export const SQUAD_SLOTS: { id: SquadSlotId; emoji: string; text: string; href: string }[] = [
  { id: "inicio", emoji: "⭐", text: "Desde el principio", href: "/juego/personajes" },
  { id: "partida", emoji: "⚔️", text: "Gana tu primera partida en el mapa", href: "/juego" },
  { id: "huevo", emoji: "🥚", text: "Abre tu primer huevo de la racha", href: "/juego/objetivos/racha" },
  { id: "nivel", emoji: "🛂", text: `Llega al nivel ${SQUAD_SLOT_LEVEL} del pasaporte`, href: "/juego/pasaporte" },
  { id: "maestro", emoji: "👑", text: `Llega al nivel ${SQUAD_SLOT_MASTER} del pasaporte`, href: "/juego/pasaporte" },
];
/** Lo más que puede llegar a tener tu equipo. */
export const MAX_ACTIVE_CARDS = SQUAD_SLOTS.length;
// ---------- Tienda ----------
/** Ofertas del día: 3 personajes con descuento, iguales para todos. */
export const DEALS = 1; // Pau, 17-12-2026: una sola oferta del día
export const DEAL_OFF = 0.4;
/** Los sobres de la tienda valen lo que traen de media: no son un atajo para llenar la colección. */
export const BIG_PACK = { n: 5, price: 900 };
/** Un Oro al azar cuesta lo mismo que el Oro más barato elegido: lo compras por la ilusión de que salga uno mejor. */
export const GOLD_PACK_PRICE = 1200;
export const EXTRA_ATTACK_PRICE = 40;
export const MAX_EXTRA_BUY = 2;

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
/** Contra el líder: si el equipo al que atacas va primero en el mapa y os saca al menos tantos países, cada victoria cuenta 1 más. Así nadie se escapa solo. */
export const LEADER_GAP = 10;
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
/** Paúntos: lección, partida ganada/jugada, día que entras, Paúnto que te dan en la comunidad y publicación que compartes fuera. */
export const XP = { lesson: 10, win: 3, played: 1, day: 2, given: 1, share: 1, week: 30 };
/** Semana activa: si haces lecciones en tantos días distintos de una semana (de lunes a domingo), +XP.week Paúntos y un sobre. */
export const ACTIVE_WEEK_DAYS = 3;
/** Lo que dan la primera lección y la primera victoria de cada día (antes daban un sobre cada una). */
export const DAILY_LESSON_COINS = 20;
export const DAILY_WIN_COINS = 20;
/** Como mucho, estas veces al día se gana un Paúnto por compartir (para que no se pueda hacer trampa a base de clics). */
export const SHARE_DAILY = 5;
/** El nivel más alto. Nadie pasa de aquí. */
export const LEVEL_MAX = 100;
/**
 * Lo que cuesta pasar del nivel L al L+1: los dos primeros, muy poco (se sube el primer día);
 * después, cada nivel cuesta más que el anterior (ver levelCost).
 */
/**
 * Hasta el 25 sube un 4,5 % por nivel (el 25 llega en 3–7 semanas). Desde ahí, un 9 % por nivel hasta el tope:
 * muy constante, el 50 en unos 5 meses; normal, en un año; el 100, en unos 2 años muy constante.
 * (Probado con 10 alumnos simulados durante 100 días: con la curva de antes el 50 llegaba en 12 semanas.)
 */
export const LEVEL_COST_CAP = 400;
const COST_24 = Math.round(20 * Math.pow(1.045, 23));
export const levelCost = (L: number) =>
  L <= 1 ? 10 : L === 2 ? 15 : L <= 24 ? Math.round(20 * Math.pow(1.045, L - 1)) : Math.min(LEVEL_COST_CAP, Math.round(COST_24 * Math.pow(1.09, L - 24)));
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

// El pasaporte ya no baja de nivel: en su lugar, la semana activa (ACTIVE_WEEK_DAYS) da Paúntos y un sobre.

// Compatibilidad: el resto del código habla de «rango» (0 = nivel 1).
export const rankFor = (xp: number) => levelOf(xp) - 1;
export const rankXp = (r: number) => levelXp(r + 1);
/** Cada nivel multiplica tus premios del juego por 1,02 con tope en ×4 (progresa bien sin romper la economía). */
export const RANK_GROWTH = 1.02;
export const MAX_PRIZE_MULT = 4;
export const prizeMult = (rank: number) => Math.min(MAX_PRIZE_MULT, Math.pow(RANK_GROWTH, Math.max(0, rank)));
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
 * - cada 10: un marco de foto nuevo y sobres dorados (los grandes momentos; el 10 da sobres normales y el primer dorado llega al 15);
 * - cada 5: sobres;
 * - acabados en 3: un protector de racha;
 * - acabados en 7: una bolsa grande de monedas;
 * - el resto: monedas, cada vez más.
 */
export function levelPrize(L: number): LevelPrize {
  if (L === 100) return { emoji: "👑", label: "Marco galaxia + 5 sobres dorados + 1.000 monedas", frame: "galaxia", gold: 5, coins: 1000 };
  // El primer sobre dorado, al 15 (no al 10): el primer Oro se gana, no llega el primer día
  if (L === 10) return { emoji: "🖼️", label: "Marco de bronce + 2 sobres", frame: "bronce", packs: 2 };
  if (L === 15) return { emoji: "✨", label: "1 sobre dorado", gold: 1 };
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
  | "dado"
  | "revancha"
  | "vista"
  | "extra"
  | "muralla"
  | "estudio"
  | "tiempo"
  | "vigia"
  | "salvavidas"
  | "botin"
  | "ruleta"
  | "madrugador"
  | "iman"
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
/** Una habilidad: su nombre, su tipo y la frase que dice lo que hace con su número (el número lo pone cada personaje). */
type Ability = { name: string; kind: AbilityKind; text: (v: number) => string };

/** «Equipo»: lo máximo que recibe cada compañero en un día. */
export const EQUIPO_DAY_MAX = 20;

const veces = (v: number, uno: string, varios: string) => (v === 1 ? uno : `${v} ${varios}`);

// Los textos están escritos para alguien que acaba de llegar: qué pasa, cuándo y cuánto, sin palabras del juego sin explicar.
export const ABILITIES: Record<AbilityId, Ability> = {
  // En la partida: se notan mientras respondes (las que más se sienten)
  quitar: {
    name: "Descarte",
    kind: "partida",
    text: (v) => `en cada partida te sale un botón «Descartar»: lo puedes usar ${veces(v, "1 vez", "veces")} y quita una respuesta incorrecta de la pregunta`,
  },
  reloj: { name: "Reloj", kind: "partida", text: (v) => `tienes ${v} segundos más para responder cada pregunta (sin Reloj tienes ${QUESTION_MS / 1000})` },
  remate: {
    name: "Remate",
    kind: "partida",
    text: (v) => `la última pregunta de cada partida vale ${v === 1 ? "doble" : "triple"}: si la aciertas, cuenta como ${v + 1} aciertos y te da ${v === 1 ? "el doble" : "el triple"} de puntos`,
  },
  // Atacar
  golpe: { name: "Golpe", kind: "atacar", text: (v) => `cada victoria tuya en el mapa cuenta como ${v + 1}: conquistas países ${v === 1 ? "el doble" : v === 2 ? "el triple" : `${v + 1} veces`} de rápido` },
  doble: { name: "Doble", kind: "atacar", text: (v) => `tu primera victoria de cada día en el mapa cuenta como ${v + 1} victorias` },
  dado: { name: "Dado", kind: "atacar", text: (v) => `cada vez que ganas en el mapa, hay un ${v} % de probabilidad de que tu victoria cuente como 2` },
  revancha: {
    name: "Revancha",
    kind: "atacar",
    text: (v) => `si el otro equipo os ha quitado un país hace menos de ${REVENGE_HOURS} horas, cada victoria tuya para recuperarlo cuenta como ${v + 1}`,
  },
  vista: { name: "Vista", kind: "atacar", text: (v) => `en el mapa se te marcan los ${v} países del otro equipo más fáciles de quitar (los que tienen menos defensa)` },
  extra: { name: "Ataque extra", kind: "atacar", text: (v) => `puedes atacar ${veces(v, "1 vez más", "veces más")} cada día: ${ATTACKS_PER_DAY + v} en vez de ${ATTACKS_PER_DAY}` },
  // Defender
  muralla: {
    name: "Muralla",
    kind: "defender",
    text: (v) => `cuando ganas una defensa, el país se refuerza: al otro equipo le ${v === 1 ? "hará falta 1 victoria más" : `harán falta ${v} victorias más`} para quitároslo (aunque ya estuviera al máximo)`,
  },
  estudio: {
    name: "Estudio",
    kind: "defender",
    text: (v) => `cada lección que haces refuerza el país más débil de tu equipo con ${v + 1} de defensa en vez de 1 (la defensa son las victorias que le faltan al otro equipo para quitároslo)`,
  },
  tiempo: { name: "Tiempo", kind: "defender", text: (v) => `cuando te atacan un país, tienes ${v} horas para defenderlo en vez de ${DEFEND_HOURS}` },
  vigia: {
    name: "Vigía",
    kind: "defender",
    text: () => `puedes defender los países de cualquier compañero desde el primer momento (sin Vigía, solo en las ${RESCUE_HOURS} últimas horas)`,
  },
  escudo: { name: "Escudo", kind: "defender", text: (v) => `cuando ganas una defensa, ese país queda protegido ${v} horas: nadie lo puede atacar` },
  salvavidas: {
    name: "Salvavidas",
    kind: "defender",
    text: (v) => `cada semana te regala ${veces(v, "1 protector", "protectores")} de racha: si un día no entras, tu racha no se rompe`,
  },
  // Premios
  botin: { name: "Botín", kind: "premios", text: (v) => `cada vez que ganas una partida te llevas ${v} monedas más` },
  ruleta: {
    name: "Ruleta",
    kind: "premios",
    text: (v) => `cada vez que ganas, gira una ruleta que multiplica las monedas de esa victoria: ${ruletaSlots(v).map((x) => `×${x}`).join(", ")} (cada casilla igual de probable)`,
  },
  madrugador: { name: "Madrugador", kind: "premios", text: (v) => `tu primera partida de cada día te da ${v} monedas, ganes o pierdas` },
  iman: { name: "Imán", kind: "premios", text: (v) => `tu álbum de cromos de los cursos te da un ${v} % más de monedas cada día` },
  suerte: { name: "Suerte", kind: "premios", text: (v) => `en los sobres te salen más personajes de Plata y de Oro (un ${v} % más de probabilidad)` },
  equipo: {
    name: "Equipo",
    kind: "premios",
    text: (v) => `cuando ganas una partida, cada compañero de tu equipo que haya jugado hoy recibe ${v} ${v === 1 ? "moneda" : "monedas"} (como mucho ${EQUIPO_DAY_MAX} al día cada uno)`,
  },
  // De pique: se notan en el otro equipo
  ladron: { name: "Ladrón", kind: "pique", text: (v) => `cuando le ganas un país a otro equipo, le quitas hasta ${v} monedas a quien lo defendía y te las quedas` },
  burla: { name: "Burla", kind: "pique", text: (v) => `cuando le ganas un país a otro equipo, te llevas ${v} monedas y a todo ese equipo le llega un mensaje de burla tuyo` },
  contra: {
    name: "Contraataque",
    kind: "pique",
    text: (v) => `cuando ganas una defensa, tienes ${veces(v, "1 ataque más", "ataques más")} ese día para devolverles el golpe`,
  },
};
export const isAbility = (a: unknown): a is AbilityId => typeof a === "string" && a in ABILITIES;
export const abilityText = (a: AbilityId, value: number) => ABILITIES[a].text(value);

/** Lo que multiplica la Ruleta: 4 casillas, todas igual de probables. */
export const ruletaSlots = (v: number) => (v >= 5 ? [2, 3, 4, v] : [1, 1, 2, v]);

/** Colores del tipo de habilidad. */
export const KIND_COLOR = { partida: "#bf5af2", atacar: "#30d158", defender: "#3b8bff", premios: "#ff9f0a", pique: "#ff375f" } as const;
export const KIND_NAME = { partida: "En la partida", atacar: "Atacar", defender: "Defender", premios: "Premios", pique: "Pique" } as const;
export const KIND_EMOJI = { partida: "❓", atacar: "⚔️", defender: "🛡️", premios: "🪙", pique: "😈" } as const;
/** Para qué sirve cada tipo de habilidad, dicho en una frase. */
export const KIND_HINT = {
  partida: "Te ayuda mientras respondes las 5 preguntas de una partida.",
  atacar: "Para conquistar un país hacen falta varias victorias: estas hacen que necesites menos.",
  defender: "Cada país tiene defensa: las victorias que le faltan al otro equipo para quitároslo. Estas la suben.",
  premios: "Te dan más monedas y mejores sobres.",
  pique: "Se notan en el otro equipo cuando le ganas un país.",
} as const;
/** Cuánto puede pasar la Muralla del máximo de defensa de un país. */
export const WALL_OVER = 3;
/** La frase de la habilidad empezando en mayúscula y con punto final. */
export const sentence = (t: string) => `${t.charAt(0).toUpperCase()}${t.slice(1)}${/[.!?]$/.test(t) ? "" : "."}`;

// ---------- Los personajes del juego (5.3) ----------
/**
 * Dos clases de personajes:
 * - los del álbum (los de los cursos): se consiguen acabando su curso y solo dan monedas cada día (5.1);
 * - los del juego (estos): salen en sobres y en la tienda, y cada uno tiene una habilidad.
 * Cada personaje del juego tiene una sola forma para siempre: Normal, Plata u Oro (Oro es la mejor). Cuanto más raro, mejor habilidad.
 */
export type Tier = "comun" | "plata" | "oro";
export const TIERS: Record<Tier, { name: string; emoji: string; color: string; bg: [string, string] }> = {
  comun: { name: "Normal", emoji: "⚪", color: "#e6ebf2", bg: ["#ffffff", "#dfe3e8"] },
  plata: { name: "Plata", emoji: "🥈", color: "#c9d4e2", bg: ["#f4f6f9", "#9aa3ae"] },
  oro: { name: "Oro", emoji: "🥇", color: "#ffd60a", bg: ["#fff1a8", "#d99a0e"] },
};
export const TIER_ORDER: Tier[] = ["comun", "plata", "oro"];
export const tierOf = (rarity: string): Tier => (rarity in TIERS ? (rarity as Tier) : "comun");

export type GameChar = { slug: string; name: string; tier: Tier; ability: AbilityId; value: number; emoji: string; image?: string };

/** Los 33 personajes del juego. Con `image: "webp"` usan su imagen (900×1200, en public/seed/personajes); los demás, un icono provisional (.svg con su emoji). */
export const GAME_CHARACTERS: GameChar[] = [
  // Normales: ayudan un poco
  { slug: "pepe-seta", name: "Pepe Seta", tier: "comun", ability: "botin", value: 2, emoji: "🍄", image: "webp" },
  { slug: "ramiro-todo", name: "Ramiro Todo", tier: "comun", ability: "vista", value: 3, emoji: "🔭", image: "webp" },
  { slug: "paco-ciencia", name: "Paco Ciencia", tier: "comun", ability: "tiempo", value: 36, emoji: "🧪", image: "webp" },
  { slug: "juan-todos", name: "Juan Todos", tier: "comun", ability: "equipo", value: 3, emoji: "🤝", image: "webp" },
  { slug: "tic-tac", name: "Tic Tac", tier: "comun", ability: "reloj", value: 3, emoji: "⏰", image: "webp" },
  { slug: "madru-gada", name: "Madru Gada", tier: "comun", ability: "madrugador", value: 5, emoji: "🌅", image: "webp" },
  { slug: "dani-dado", name: "Dani Dado", tier: "comun", ability: "dado", value: 20, emoji: "🎲", image: "webp" },
  { slug: "imanol", name: "Imanol", tier: "comun", ability: "iman", value: 25, emoji: "🧲", image: "webp" },
  { slug: "vigi-lante", name: "Vigi Lante", tier: "comun", ability: "vigia", value: 1, emoji: "👀", image: "webp" },
  { slug: "burli-ta", name: "Burli Ta", tier: "comun", ability: "burla", value: 3, emoji: "😜", image: "webp" },
  // Plata
  { slug: "lola-pista", name: "Lola Pista", tier: "plata", ability: "quitar", value: 1, emoji: "🔎", image: "webp" },
  { slug: "leo-mucho", name: "Leo Mucho", tier: "plata", ability: "estudio", value: 1, emoji: "📖", image: "webp" },
  { slug: "paco-raza", name: "Paco Raza", tier: "plata", ability: "muralla", value: 1, emoji: "🛡️", image: "webp" },
  { slug: "tere-vancha", name: "Tere Vancha", tier: "plata", ability: "revancha", value: 1, emoji: "😤", image: "webp" },
  { slug: "fortu-nata", name: "Fortu Nata", tier: "plata", ability: "suerte", value: 20, emoji: "🍀", image: "webp" },
  { slug: "salva-dora", name: "Salva Dora", tier: "plata", ability: "salvavidas", value: 1, emoji: "🛟", image: "webp" },
  { slug: "otto-vez", name: "Otto Vez", tier: "plata", ability: "extra", value: 1, emoji: "🔁", image: "webp" },
  { slug: "robin-bolsillos", name: "Robin Bolsillos", tier: "plata", ability: "ladron", value: 5, emoji: "👝", image: "webp" },
  { slug: "rule-tita", name: "Rule Tita", tier: "plata", ability: "ruleta", value: 3, emoji: "🎡", image: "webp" },
  { slug: "bumeran-ramon", name: "Bumerán Ramón", tier: "plata", ability: "contra", value: 1, emoji: "🪃", image: "webp" },
  // Oro
  { slug: "duplicata", name: "Duplicata", tier: "oro", ability: "doble", value: 1, emoji: "✌️", image: "webp" },
  { slug: "lenta-mente", name: "Lenta Mente", tier: "oro", ability: "reloj", value: 8, emoji: "🐢", image: "webp" },
  { slug: "gol-azo", name: "Gol Azo", tier: "oro", ability: "remate", value: 1, emoji: "⚽", image: "webp" },
  { slug: "escu-dero", name: "Escu Dero", tier: "oro", ability: "escudo", value: 12, emoji: "🛡️", image: "webp" },
  { slug: "don-dinero", name: "Don Dinero", tier: "oro", ability: "botin", value: 6, emoji: "💰", image: "webp" },
  { slug: "profe-sora", name: "Profe Sora", tier: "oro", ability: "estudio", value: 2, emoji: "🎓", image: "webp" },
  { slug: "ladri-llo", name: "Ladri Llo", tier: "oro", ability: "muralla", value: 2, emoji: "🧱", image: "webp" },
  { slug: "tijeri-tas", name: "Tijeri Tas", tier: "oro", ability: "quitar", value: 2, emoji: "✂️", image: "webp" },
  // (Antes eran Iconos: ahora son Oro, la mejor forma)
  { slug: "mazo-lina", name: "Mazo Lina", tier: "oro", ability: "golpe", value: 1, emoji: "🔨", image: "webp" },
  { slug: "tri-plete", name: "Tri Plete", tier: "oro", ability: "remate", value: 2, emoji: "🏆", image: "webp" },
  { slug: "dona-fortuna", name: "Doña Fortuna", tier: "oro", ability: "ruleta", value: 5, emoji: "🎰", image: "webp" },
  { slug: "mil-manos", name: "Mil Manos", tier: "oro", ability: "extra", value: 2, emoji: "🙌", image: "webp" },
  { slug: "fortale-za", name: "Fortale Za", tier: "oro", ability: "escudo", value: 24, emoji: "🏰", image: "webp" },
];
/** El id de su fila en la tabla de personajes. */
export const charId = (slug: string) => `esp-${slug}`;
/** `?v=` cambia cuando se renuevan los dibujos, para que nadie vea la imagen vieja de caché. */
export const CHAR_IMAGES_V = 5;
export const charImage = (c: GameChar) => `/seed/personajes/${c.slug}.${c.image ?? "svg"}?v=${CHAR_IMAGES_V}`;
/**
 * Personajes exclusivos: no salen en sobres ni en la tienda. Solo se ganan como premio individual al acabar una temporada del mapa.
 * Tan buenos como un Oro (no más, para que ganar una temporada no decida la siguiente).
 */
export const EXCLUSIVE_CHARACTERS: GameChar[] = [
  { slug: "conquista-dora", name: "Conquista Dora", tier: "oro", ability: "dado", value: 50, emoji: "🚩", image: "webp" },
  { slug: "defen-sora", name: "Defen Sora", tier: "oro", ability: "muralla", value: 3, emoji: "🛡️", image: "webp" },
  { slug: "apren-diz", name: "Apren Diz", tier: "oro", ability: "estudio", value: 3, emoji: "🎓", image: "webp" },
];
export const EXCLUSIVE_IDS = new Set(EXCLUSIVE_CHARACTERS.map((c) => charId(c.slug)));
export const GAME_CHAR: Record<string, GameChar> = Object.fromEntries([...GAME_CHARACTERS, ...EXCLUSIVE_CHARACTERS].map((c) => [charId(c.slug), c]));

// ---------- Temporadas del mapa ----------
/**
 * El mapa va por temporadas de 13 semanas (unos 3 meses): un mes para repartirse el mundo y dos de guerra.
 * Al acabar, gran final: premios por puesto a todos los que han jugado la temporada, 3 premios individuales
 * (cada uno con un personaje exclusivo), el campeón luce 🏆 toda la temporada siguiente y queda en el Salón de la fama.
 * Después los países vuelven a ser libres y los equipos se igualan.
 * Lo personal (pasaporte, personajes, colección, huecos, racha) no se reinicia nunca.
 * Antes de SEASON_START es pretemporada: se puede jugar para practicar y el primer día de la temporada 1 el mapa
 * vuelve a empezar de cero (sin premios).
 */
export const SEASON_START = "2027-01-01";
export const SEASON_DAYS = 91;
const dayNum = (d: string) => Math.floor(Date.parse(d + "T12:00:00Z") / 864e5);
/** Número de temporada de un día (0 = antes de la primera). */
export const seasonOf = (day: string) => (day < SEASON_START ? 0 : Math.floor((dayNum(day) - dayNum(SEASON_START)) / SEASON_DAYS) + 1);
/** Primer día de la temporada n y primer día de la siguiente (el final, sin incluir). */
export const seasonRange = (n: number) => {
  const from = new Date((dayNum(SEASON_START) + (n - 1) * SEASON_DAYS) * 864e5).toISOString().slice(0, 10);
  const to = new Date((dayNum(SEASON_START) + n * SEASON_DAYS) * 864e5).toISOString().slice(0, 10);
  return { from, to };
};
/** Premio de cada puesto del equipo, para cada uno que ha jugado la temporada en ese equipo. */
export const SEASON_PRIZES: { gold: number; packs: number; coins: number; label: string }[] = [
  { gold: 3, packs: 0, coins: 1000, label: "3 sobres dorados + 1.000 monedas + 🏆 junto a tu nombre toda la temporada siguiente" },
  { gold: 2, packs: 0, coins: 500, label: "2 sobres dorados + 500 monedas" },
  { gold: 1, packs: 0, coins: 250, label: "1 sobre dorado + 250 monedas" },
  { gold: 0, packs: 3, coins: 100, label: "3 sobres + 100 monedas" },
];
/** Los premios individuales: el mejor de toda la escuela en cada cosa, sea del equipo que sea. */
export type SeasonAwardId = "conquista" | "defensa" | "lecciones";
export const SEASON_AWARDS: { id: SeasonAwardId; emoji: string; name: string; what: string; char: string }[] = [
  { id: "conquista", emoji: "🚩", name: "Gran conquista", what: "quien más países conquista", char: "esp-conquista-dora" },
  { id: "defensa", emoji: "🛡️", name: "Muralla de la escuela", what: "quien más defensas gana", char: "esp-defen-sora" },
  { id: "lecciones", emoji: "🎓", name: "Mente brillante", what: "quien más lecciones hace", char: "esp-apren-diz" },
];
/** Si ya tiene ese personaje exclusivo, en su lugar: */
export const SEASON_AWARD_REPEAT = { gold: 2, label: "2 sobres dorados" };

/** Si te sale uno que ya tienes: monedas al momento (5.4). */
export const REPEAT_COINS: Record<Tier, number> = { comun: 5, plata: 15, oro: 40 };
/** Qué forma trae un sobre (en %). */
export const PACK_TIER_ODDS: Record<Tier, number> = { comun: 74, plata: 24, oro: 2 };
/** Si abres tantos sobres seguidos sin Oro, el siguiente lo trae seguro. */
export const PITY = 30;
/** Precio en la tienda. */
export type PriceBand = "estrella" | "fuerte" | "normal";
/** Lo que cuesta cada personaje en la tienda: depende de su forma y de lo fuerte que es (no todos los Oros valen lo mismo). */
export const CHAR_PRICE: Record<Tier, Record<PriceBand, number>> = {
  comun: { estrella: 150, fuerte: 80, normal: 50 },
  plata: { estrella: 600, fuerte: 400, normal: 250 },
  oro: { estrella: 5000, fuerte: 2500, normal: 1200 },
};
/** Los más fuertes de cada forma («estrella») y los más flojos («normal»); el resto, «fuerte». */
const BAND_OF: Record<string, PriceBand> = {
  "mazo-lina": "estrella", "mil-manos": "estrella",
  "gol-azo": "normal", "escu-dero": "normal", "lenta-mente": "normal", "don-dinero": "normal", "profe-sora": "normal", "ladri-llo": "normal",
  "otto-vez": "estrella", "lola-pista": "estrella", "fortu-nata": "estrella",
  "salva-dora": "normal", "bumeran-ramon": "normal",
  "dani-dado": "estrella", "paco-ciencia": "estrella",
  "pepe-seta": "fuerte", "ramiro-todo": "fuerte", "juan-todos": "fuerte", "tic-tac": "fuerte", "madru-gada": "fuerte", "imanol": "fuerte",
  "vigi-lante": "normal", "burli-ta": "normal",
};
export const BAND_NAME: Record<PriceBand, string> = { estrella: "Estrella", fuerte: "Fuerte", normal: "Normal" };
export const bandOf = (c: GameChar): PriceBand => BAND_OF[c.slug] ?? "fuerte";
export const priceOf = (c: GameChar) => CHAR_PRICE[c.tier][bandOf(c)];
/** Las estrellas salen 3 veces menos en los sobres que los demás de su forma: lo seguro es ahorrar para comprarlas. */
export const STAR_PACK_WEIGHT = 1 / 3;

// ---------- El álbum da monedas (5.1) ----------
/**
 * Monedas al día de cada personaje del álbum, según las lecciones de su curso: más curso, más monedas.
 * (No por rareza: hay cursos de oro con 1 lección y comunes con 75.)
 */
export const ALBUM_BANDS = [
  { upTo: 5, coins: 1 },
  { upTo: 15, coins: 2 },
  { upTo: 30, coins: 3 },
  { upTo: 60, coins: 4 },
  { upTo: Infinity, coins: 5 },
];
export const albumCoins = (lessons: number) => ALBUM_BANDS.find((b) => lessons <= b.upTo)?.coins ?? 1;
/** Se guardan como mucho 3 días: hay que venir a recogerlas. */
export const ALBUM_MAX_DAYS = 3;
/**
 * Tope de monedas del álbum al día (antes del Imán). Salen cursos nuevos cada semana: sin tope, el álbum acabaría dando
 * más que todo el juego junto y las monedas dejarían de valer. Con el tope, los cromos nuevos siguen sumando hasta llegar a él.
 */
export const ALBUM_DAY_MAX = 50;
/** Como mucho, tantos sobres por terminar cursos en una semana (de lunes a domingo). Los que pasen, en monedas. */
export const COURSE_PACKS_WEEK = 3;
export const COURSE_PACK_COINS = 50;

/** Lo que se abre poco a poco (9.1). */
export type UnlockId = "libres" | "racha" | "tienda" | "retos" | "personajes" | "social" | "hoy" | "logros";
export const UNLOCKS: Record<UnlockId, { emoji: string; title: string; text: string }> = {
  libres: { emoji: "🌍", title: "¡Bienvenido a la vuelta al mundo!", text: "Ataca países libres respondiendo 5 preguntas de los cursos." },
  racha: { emoji: "🔥", title: "¡Se abre la racha!", text: "Cada día que hagas una lección o un ataque, tu racha sube." },
  tienda: { emoji: "🛒", title: "¡Se abre la tienda!", text: "Aquí compras sobres y personajes del juego." },
  retos: { emoji: "⚔️", title: "¡Ya puedes retar!", text: "Ataca países de otros equipos. Alguien de ese equipo tendrá 24 horas para defenderlo." },
  personajes: { emoji: "🃏", title: "¡Tus personajes!", text: "Cada personaje del juego tiene una habilidad. Solo cuentan los de tu equipo: empiezas con 1 hueco y vas abriendo más (hasta 5) mientras juegas." },
  social: { emoji: "🤝", title: "¡Juega con tu equipo!", text: "Haz racha con un compañero de tu equipo." },
  hoy: { emoji: "🎁", title: "¡El cofre y las misiones!", text: "Un cofre gratis cada pocas horas y misiones nuevas cada día. Están en Objetivos." },
  logros: { emoji: "🏅", title: "¡Se abren los logros!", text: "Medallas por aprender, jugar y ayudar. Muchas son secretas. Están en Objetivos." },
};
