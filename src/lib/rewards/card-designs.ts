import type { CSSProperties } from "react";

/**
 * Tu carta de alumno (como la carta de un jugador): aspecto de cada categoría y de cada diseño.
 * Se usa en el servidor y en el navegador.
 */

export type StatKey = "con" | "cur" | "tes" | "com" | "ayu" | "col";

export const STATS: { key: StatKey; code: string; name: string; how: string; role: string }[] = [
  { key: "con", code: "CON", name: "Constancia", how: "Días que entras en los últimos 30", role: "Constante" },
  { key: "cur", code: "CUR", name: "Cursos", how: "Lecciones que has completado", role: "Estudioso" },
  { key: "tes", code: "TES", name: "Tests", how: "Tests aprobados (los plenos cuentan doble)", role: "Cerebro" },
  { key: "com", code: "COM", name: "Comunidad", how: "Publicaciones y comentarios", role: "Social" },
  { key: "ayu", code: "AYU", name: "Ayuda", how: "«Me gusta» que te dan los demás", role: "Mentor" },
  { key: "col", code: "COL", name: "Álbum", how: "Personajes de tu álbum", role: "Coleccionista" },
];

export type Tier = "bronce" | "plata" | "oro" | "elite";

export const TIERS: Record<Tier, { name: string; min: number; bg: string; ink: string; line: string; glow: string }> = {
  bronce: {
    name: "Bronce",
    min: 0,
    bg: "linear-gradient(160deg,#f0c49e 0%,#c07c4c 38%,#8a4f28 70%,#5e3216 100%)",
    ink: "#2a1405",
    line: "rgba(42,20,5,.25)",
    glow: "rgba(192,124,76,.55)",
  },
  plata: {
    name: "Plata",
    min: 60,
    bg: "linear-gradient(160deg,#ffffff 0%,#d3d9e0 35%,#9aa4b0 70%,#6b7582 100%)",
    ink: "#141a22",
    line: "rgba(20,26,34,.22)",
    glow: "rgba(170,185,205,.7)",
  },
  oro: {
    name: "Oro",
    min: 75,
    bg: "linear-gradient(160deg,#fff6c4 0%,#f5cf4a 32%,#d49a0c 66%,#9a6a00 100%)",
    ink: "#2a1d00",
    line: "rgba(42,29,0,.25)",
    glow: "rgba(245,190,40,.75)",
  },
  elite: {
    name: "Élite",
    min: 85,
    bg: "radial-gradient(circle at 70% 20%,#7b3cff 0%,transparent 55%),linear-gradient(160deg,#25124f 0%,#120a2e 55%,#05030f 100%)",
    ink: "#ffe08a",
    line: "rgba(255,224,138,.3)",
    glow: "rgba(150,80,255,.8)",
  },
};

/** Diseños especiales: se compran en el mercado, se ganan en retos o siendo alumno de la semana. */
export type DesignId =
  | "aurora" | "neon" | "hielo" | "lava" | "galaxia" | "oronegro" | "coleccionista" | "semana"
  | "sakura" | "oceano" | "atardecer" | "selva" | "matrix" | "holograma" | "ororosa" | "volcan" | "nube"
  | "azulgrana" | "merengue" | "rojiblanca" | "xeneize" | "bandaroja" | "verdiblanca" | "albiceleste" | "laroja" | "amarilla" | "tricolor";

export const DESIGNS: Record<DesignId, { name: string; bg: string; ink: string; line: string; glow: string; label?: string }> = {
  aurora: {
    name: "Aurora",
    bg: "radial-gradient(circle at 20% 15%,#5ef2ff 0%,transparent 45%),radial-gradient(circle at 85% 80%,#ff4fd8 0%,transparent 50%),linear-gradient(160deg,#2a2fd6,#5a16b8 60%,#1a0752)",
    ink: "#ffffff",
    line: "rgba(255,255,255,.3)",
    glow: "rgba(120,90,255,.8)",
  },
  neon: {
    name: "Neón",
    bg: "linear-gradient(160deg,#0b0b14,#141432 60%,#0b0b14)",
    ink: "#39ff9f",
    line: "rgba(57,255,159,.35)",
    glow: "rgba(57,255,159,.75)",
  },
  hielo: {
    name: "Hielo",
    bg: "radial-gradient(circle at 75% 10%,#ffffff 0%,transparent 40%),linear-gradient(160deg,#e6faff,#8fdcf5 45%,#2f86b8 100%)",
    ink: "#06304a",
    line: "rgba(6,48,74,.25)",
    glow: "rgba(110,210,245,.8)",
  },
  lava: {
    name: "Lava",
    bg: "radial-gradient(circle at 30% 90%,#ffb02e 0%,transparent 45%),linear-gradient(160deg,#ff5a2a,#c3133f 50%,#3a0510 100%)",
    ink: "#fff4e0",
    line: "rgba(255,244,224,.3)",
    glow: "rgba(255,80,40,.8)",
  },
  galaxia: {
    name: "Galaxia",
    bg: "radial-gradient(1px 1px at 20% 30%,#fff 50%,transparent 51%),radial-gradient(1.5px 1.5px at 70% 15%,#fff 50%,transparent 51%),radial-gradient(1px 1px at 40% 70%,#fff 50%,transparent 51%),radial-gradient(1px 1px at 85% 55%,#fff 50%,transparent 51%),radial-gradient(circle at 60% 40%,#7a2cff 0%,transparent 50%),radial-gradient(circle at 25% 80%,#1d7bff 0%,transparent 45%),linear-gradient(160deg,#0a0420,#05020f)",
    ink: "#ffffff",
    line: "rgba(255,255,255,.28)",
    glow: "rgba(122,44,255,.85)",
  },
  oronegro: {
    name: "Oro negro",
    bg: "linear-gradient(160deg,#2b2412 0%,#0d0b06 45%,#000 100%)",
    ink: "#f5cf4a",
    line: "rgba(245,207,74,.35)",
    glow: "rgba(245,207,74,.7)",
  },
  coleccionista: {
    name: "Coleccionista",
    bg: "radial-gradient(circle at 80% 15%,#b6ffda 0%,transparent 40%),linear-gradient(160deg,#18c98a,#0b7a5a 55%,#04362a 100%)",
    ink: "#ffffff",
    line: "rgba(255,255,255,.3)",
    glow: "rgba(24,201,138,.8)",
  },
  sakura: {
    name: "Sakura",
    bg: "radial-gradient(circle at 80% 15%,#ffffff 0%,transparent 35%),radial-gradient(circle at 15% 85%,#ff8fc1 0%,transparent 45%),linear-gradient(160deg,#ffe1ee,#ffa6cf 50%,#d94f8f 100%)",
    ink: "#4a0f2a",
    line: "rgba(74,15,42,.22)",
    glow: "rgba(255,140,190,.8)",
  },
  oceano: {
    name: "Océano",
    bg: "radial-gradient(circle at 30% 10%,#7ff5ff 0%,transparent 40%),linear-gradient(170deg,#00b4d8,#0077b6 45%,#03045e 100%)",
    ink: "#ffffff",
    line: "rgba(255,255,255,.3)",
    glow: "rgba(0,180,216,.8)",
  },
  atardecer: {
    name: "Atardecer",
    bg: "radial-gradient(circle at 50% 75%,#ffe07a 0%,transparent 30%),linear-gradient(180deg,#5b2a86 0%,#e2557a 45%,#ff9e4f 75%,#ffd36b 100%)",
    ink: "#ffffff",
    line: "rgba(255,255,255,.3)",
    glow: "rgba(255,130,90,.8)",
  },
  selva: {
    name: "Selva",
    bg: "radial-gradient(circle at 75% 20%,#b8ff6b 0%,transparent 40%),linear-gradient(160deg,#3fae4a,#16753a 50%,#06301a 100%)",
    ink: "#f2ffe6",
    line: "rgba(242,255,230,.3)",
    glow: "rgba(90,210,90,.8)",
  },
  matrix: {
    name: "Matrix",
    bg: "repeating-linear-gradient(90deg,rgba(0,255,90,.09) 0 2px,transparent 2px 14px),linear-gradient(180deg,#001a08,#000 70%)",
    ink: "#3dff7a",
    line: "rgba(61,255,122,.35)",
    glow: "rgba(0,255,90,.7)",
  },
  holograma: {
    name: "Holograma",
    bg: "linear-gradient(125deg,#ff9bd2 0%,#a3b8ff 25%,#8ff7e1 50%,#fff59b 75%,#ff9bd2 100%)",
    ink: "#1c1440",
    line: "rgba(28,20,64,.22)",
    glow: "rgba(190,170,255,.9)",
  },
  ororosa: {
    name: "Oro rosa",
    bg: "radial-gradient(circle at 75% 15%,#fff 0%,transparent 35%),linear-gradient(160deg,#f9d9c9,#e8a99a 45%,#b76e79 100%)",
    ink: "#3d1a1f",
    line: "rgba(61,26,31,.22)",
    glow: "rgba(232,169,154,.85)",
  },
  volcan: {
    name: "Volcán",
    bg: "radial-gradient(circle at 50% 100%,#ff6a00 0%,transparent 45%),radial-gradient(circle at 50% 110%,#ffd000 0%,transparent 25%),linear-gradient(180deg,#1a1a1a,#2b0f05 70%)",
    ink: "#ffb36b",
    line: "rgba(255,179,107,.3)",
    glow: "rgba(255,100,0,.8)",
  },
  nube: {
    name: "Nube",
    bg: "radial-gradient(circle at 25% 30%,#fff 0%,transparent 35%),radial-gradient(circle at 75% 65%,#fff 0%,transparent 35%),linear-gradient(180deg,#bfe3ff,#e9f5ff)",
    ink: "#123a63",
    line: "rgba(18,58,99,.2)",
    glow: "rgba(150,200,255,.8)",
  },
  azulgrana: {
    name: "Azulgrana",
    bg: "repeating-linear-gradient(90deg,#a50044 0 22px,#004d98 22px 44px)",
    ink: "#ffd23f",
    line: "rgba(255,210,63,.4)",
    glow: "rgba(165,0,68,.75)",
    label: "CAMISETA",
  },
  merengue: {
    name: "Merengue",
    bg: "radial-gradient(circle at 80% 10%,#fff6cf 0%,transparent 35%),linear-gradient(160deg,#ffffff,#f1f1f4 60%,#d9d9e0)",
    ink: "#9a7a1c",
    line: "rgba(154,122,28,.35)",
    glow: "rgba(255,215,106,.8)",
    label: "CAMISETA",
  },
  rojiblanca: {
    name: "Rojiblanca",
    bg: "repeating-linear-gradient(90deg,#cb3524 0 20px,#ffffff 20px 40px)",
    ink: "#1b2a6b",
    line: "rgba(27,42,107,.35)",
    glow: "rgba(203,53,36,.75)",
    label: "CAMISETA",
  },
  xeneize: {
    name: "Azul y oro",
    bg: "linear-gradient(180deg,#0a2a8a 0 40%,#ffcc00 40% 58%,#0a2a8a 58% 100%)",
    ink: "#ffffff",
    line: "rgba(255,255,255,.35)",
    glow: "rgba(255,204,0,.75)",
    label: "CAMISETA",
  },
  bandaroja: {
    name: "Banda roja",
    bg: "linear-gradient(135deg,#ffffff 0 38%,#e30613 38% 58%,#ffffff 58% 100%)",
    ink: "#111111",
    line: "rgba(17,17,17,.25)",
    glow: "rgba(227,6,19,.7)",
    label: "CAMISETA",
  },
  verdiblanca: {
    name: "Verdiblanca",
    bg: "repeating-linear-gradient(90deg,#0b8a3c 0 20px,#ffffff 20px 40px)",
    ink: "#0b3d1c",
    line: "rgba(11,61,28,.3)",
    glow: "rgba(11,138,60,.75)",
    label: "CAMISETA",
  },
  albiceleste: {
    name: "Albiceleste",
    bg: "repeating-linear-gradient(90deg,#75aadb 0 22px,#ffffff 22px 44px)",
    ink: "#0b2a55",
    line: "rgba(11,42,85,.3)",
    glow: "rgba(117,170,219,.85)",
    label: "CAMISETA",
  },
  laroja: {
    name: "La Roja",
    bg: "radial-gradient(circle at 80% 15%,#ff6b5a 0%,transparent 40%),linear-gradient(160deg,#d50f20,#a00c18 60%,#5e0710)",
    ink: "#ffd23f",
    line: "rgba(255,210,63,.4)",
    glow: "rgba(213,15,32,.8)",
    label: "CAMISETA",
  },
  amarilla: {
    name: "Canarinha",
    bg: "linear-gradient(160deg,#ffe14d,#ffcf00 55%,#e6b800)",
    ink: "#0a7a3a",
    line: "rgba(10,122,58,.35)",
    glow: "rgba(255,207,0,.85)",
    label: "CAMISETA",
  },
  tricolor: {
    name: "Tricolor",
    bg: "linear-gradient(180deg,#fcd116 0 50%,#003893 50% 75%,#ce1126 75% 100%)",
    ink: "#ffffff",
    line: "rgba(255,255,255,.35)",
    glow: "rgba(252,209,22,.8)",
    label: "CAMISETA",
  },
  semana: {
    name: "Alumno de la semana",
    bg: "radial-gradient(circle at 50% 0%,rgba(255,215,100,.35) 0%,transparent 55%),linear-gradient(160deg,#1c1c1c 0%,#0a0a0a 60%,#000 100%)",
    ink: "#ffd76a",
    line: "rgba(255,215,106,.35)",
    glow: "rgba(255,200,60,.85)",
    label: "ALUMNO DE LA SEMANA",
  },
};

export type CardLook = { name: string; bg: string; ink: string; line: string; glow: string; label?: string };

/** Lo que se ve: el diseño especial que lleva puesto o, si no, el de su categoría. */
export function lookFor(tier: Tier, design: string | null | undefined): CardLook {
  if (design && Object.hasOwn(DESIGNS, design)) return DESIGNS[design as DesignId];
  return TIERS[tier];
}

/** Colores de nombre (mercado). */
export const NAME_COLORS: Record<string, { name: string; css: CSSProperties }> = {
  azul: { name: "Azul eléctrico", css: { color: "#0a6cff" } },
  lima: { name: "Verde lima", css: { color: "#1fa84f" } },
  coral: { name: "Coral", css: { color: "#ff4d5e" } },
  dorado: {
    name: "Dorado",
    css: { backgroundImage: "linear-gradient(90deg,#c08a00,#f2c230,#b07a00)", WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent" },
  },
  violeta: { name: "Violeta", css: { color: "#8b3dff" } },
  menta: { name: "Menta", css: { color: "#0fb5a0" } },
  naranja: { name: "Naranja", css: { color: "#ff7a00" } },
  fucsia: { name: "Fucsia", css: { color: "#e5199a" } },
  ororosa: {
    name: "Oro rosa",
    css: { backgroundImage: "linear-gradient(90deg,#b76e79,#f3b3a6,#b76e79)", WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent" },
  },
  fuego: {
    name: "Fuego",
    css: { backgroundImage: "linear-gradient(90deg,#ff2d2d,#ff8a00,#ffd000)", WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent" },
  },
  oceano: {
    name: "Océano",
    css: { backgroundImage: "linear-gradient(90deg,#00b4d8,#0062ff,#7a5cff)", WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent" },
  },
  galaxia: {
    name: "Galaxia",
    css: { backgroundImage: "linear-gradient(90deg,#7a2cff,#ff4fd8,#1d7bff)", WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent" },
  },
  arcoiris: {
    name: "Arcoíris",
    css: {
      backgroundImage: "linear-gradient(90deg,#ff3b30,#ff9500,#ffcc00,#34c759,#0a84ff,#af52de)",
      WebkitBackgroundClip: "text",
      backgroundClip: "text",
      color: "transparent",
    },
  },
};

/** Insignias junto al nombre (mercado). */
export const BADGES: Record<string, { name: string; emoji: string }> = {
  cohete: { name: "Cohete", emoji: "🚀" },
  cerebro: { name: "Cerebro", emoji: "🧠" },
  fuego: { name: "Fuego", emoji: "🔥" },
  unicornio: { name: "Unicornio", emoji: "🦄" },
  diamante: { name: "Diamante", emoji: "💎" },
  corona: { name: "Corona", emoji: "👑" },
  rayo: { name: "Rayo", emoji: "⚡" },
  diana: { name: "En el blanco", emoji: "🎯" },
  palmera: { name: "Nómada", emoji: "🌴" },
  mundo: { name: "Viajero", emoji: "🌍" },
  robot: { name: "Robot", emoji: "🤖" },
  mago: { name: "Mago", emoji: "🧙" },
  claqueta: { name: "Director", emoji: "🎬" },
  cascos: { name: "Creador", emoji: "🎧" },
  cafe: { name: "Café", emoji: "☕" },
  trebol: { name: "Suerte", emoji: "🍀" },
  buho: { name: "Búho", emoji: "🦉" },
  leon: { name: "León", emoji: "🦁" },
  surf: { name: "Surfero", emoji: "🏄" },
  guitarra: { name: "Rockero", emoji: "🎸" },
  dragon: { name: "Dragón", emoji: "🐉" },
  estrella: { name: "Estrella fugaz", emoji: "🌠" },
  // Solo con los templos de la racha (no se venden)
  laurel: { name: "Laurel de Apolo", emoji: "🌿" },
  tridente: { name: "Tridente", emoji: "🔱" },
  luna: { name: "Luna de Artemisa", emoji: "🌙" },
  zeus: { name: "Rayo de Zeus", emoji: "🌩️" },
  // Solo se consiguen con logros (no se venden)
  astuto: { name: "Astuto", emoji: "🦊" },
  brujula: { name: "Vuelta al mundo", emoji: "🧭" },
  pirata: { name: "Capitán pirata", emoji: "🏴‍☠️" },
  relampago: { name: "Relámpago", emoji: "🌩️" },
  cenicienta: { name: "Cenicienta", emoji: "👠" },
  arco: { name: "Robin Hood", emoji: "🏹" },
  varita: { name: "Abracadabra", emoji: "🪄" },
  murcielago: { name: "Hora bruja", emoji: "🦇" },
  hucha: { name: "Hucha llena", emoji: "🐷" },
  trofeo: { name: "Imbatible", emoji: "🏆" },
  gatonegro: { name: "Martes 13", emoji: "🐈‍⬛" },
  uvas: { name: "Las uvas", emoji: "🍇" },
};

/**
 * Celebraciones (tienda): lo que te cae por la pantalla al completar una lección,
 * y algunas con su grito en grande.
 */
export const CELEBRATIONS: Record<string, { name: string; rain: string[]; shout?: string }> = {
  gol: { name: "¡Gol!", rain: ["⚽", "🥅", "🏆", "⚽"], shout: "¡GOOOOOL!" },
  ole: { name: "¡Olé!", rain: ["💃", "🌹", "🪭", "🎸"], shout: "¡Olé!" },
  andale: { name: "¡Ándale!", rain: ["🌮", "🌵", "🪅", "🌶️"], shout: "¡Ándale!" },
  che: { name: "¡Che, qué crack!", rain: ["🧉", "🥩", "⚽", "🥟"], shout: "¡Che, qué crack!" },
  chevere: { name: "¡Qué chévere!", rain: ["☕", "🫓", "🦜", "🌺"], shout: "¡Qué chévere!" },
  bacan: { name: "¡Bacán!", rain: ["🏔️", "🍷", "🥟", "🌶️"], shout: "¡Bacán!" },
  puravida: { name: "¡Pura vida!", rain: ["🦥", "🌴", "🌋", "🦜"], shout: "¡Pura vida!" },
  wepa: { name: "¡Wepa!", rain: ["🥥", "🎶", "🏝️", "🍹"], shout: "¡Wepa!" },
  gordo: { name: "El Gordo de Navidad", rain: ["🎟️", "💰", "🎄", "coin", "💶"], shout: "¡Me ha tocado el Gordo!" },
  telenovela: { name: "Telenovela", rain: ["🌹", "😱", "🎻", "💔"], shout: "¡Nooo, Rosa María!" },
  abuela: { name: "Modo abuela", rain: ["👵", "🍲", "❤️", "🧶"], shout: "¡Ay, qué listo es mi nieto!" },
  reggaeton: { name: "Perreo intenso", rain: ["🎶", "🔥", "💃", "🕺"], shout: "¡Dale!" },
  paella: { name: "Lluvia de paella", rain: ["🥘", "🍤", "🍋", "🦐"] },
  tacos: { name: "Lluvia de tacos", rain: ["🌮", "🌯", "🥑"] },
  asado: { name: "Asado del domingo", rain: ["🥩", "🔥", "🍖", "🍷"] },
  billetes: { name: "Lluvia de billetes", rain: ["💸", "💵", "💶", "coin"], shout: "¡Ka-ching!" },
  confeti: { name: "Confeti", rain: ["🎉", "🎊", "✨", "🎉"] },
  petalos: { name: "Pétalos de cerezo", rain: ["🌸", "🌸", "💮"] },
  gatitos: { name: "Gatitos", rain: ["🐱", "😺", "🐾"] },
  unicornios: { name: "Unicornios", rain: ["🦄", "🌈", "✨"] },
  cohetes: { name: "Despegue", rain: ["🚀", "⭐", "🌙"], shout: "¡Despegamos!" },
  diamantes: { name: "Diamantes", rain: ["💎", "💎", "✨"] },
};

/** Banderas para llevar junto al nombre (tienda · tu país). */
export const FLAGS: Record<string, { name: string; emoji: string }> = {
  es: { name: "España", emoji: "🇪🇸" },
  mx: { name: "México", emoji: "🇲🇽" },
  ar: { name: "Argentina", emoji: "🇦🇷" },
  co: { name: "Colombia", emoji: "🇨🇴" },
  cl: { name: "Chile", emoji: "🇨🇱" },
  pe: { name: "Perú", emoji: "🇵🇪" },
  ve: { name: "Venezuela", emoji: "🇻🇪" },
  uy: { name: "Uruguay", emoji: "🇺🇾" },
  ec: { name: "Ecuador", emoji: "🇪🇨" },
  bo: { name: "Bolivia", emoji: "🇧🇴" },
  py: { name: "Paraguay", emoji: "🇵🇾" },
  cr: { name: "Costa Rica", emoji: "🇨🇷" },
  pa: { name: "Panamá", emoji: "🇵🇦" },
  do: { name: "República Dominicana", emoji: "🇩🇴" },
  pr: { name: "Puerto Rico", emoji: "🇵🇷" },
  cu: { name: "Cuba", emoji: "🇨🇺" },
  gt: { name: "Guatemala", emoji: "🇬🇹" },
  sv: { name: "El Salvador", emoji: "🇸🇻" },
  hn: { name: "Honduras", emoji: "🇭🇳" },
  ni: { name: "Nicaragua", emoji: "🇳🇮" },
  ad: { name: "Andorra", emoji: "🇦🇩" },
  us: { name: "Estados Unidos", emoji: "🇺🇸" },
};

/** Comida para llevar junto al nombre (tienda · comida). */
export const FOODS: Record<string, { name: string; emoji: string }> = {
  paella: { name: "Paellero", emoji: "🥘" },
  taco: { name: "Taquero", emoji: "🌮" },
  mate: { name: "Matero", emoji: "🧉" },
  arepa: { name: "Arepa lover", emoji: "🫓" },
  empanada: { name: "Empanada", emoji: "🥟" },
  asado: { name: "Parrillero", emoji: "🥩" },
  aguacate: { name: "Aguacate", emoji: "🥑" },
  picante: { name: "Picante", emoji: "🌶️" },
  tortilla: { name: "Tortilla con cebolla", emoji: "🥔" },
  churro: { name: "Churros con chocolate", emoji: "🍫" },
  ceviche: { name: "Cevichero", emoji: "🐟" },
  coco: { name: "Coco frío", emoji: "🥥" },
};

/** Insignia que se ve junto al nombre: las del mercado, banderas y comida comparten hueco. */
export function badgeLook(id: string | null | undefined): { name: string; emoji: string } | null {
  if (!id) return null;
  if (Object.hasOwn(BADGES, id)) return BADGES[id];
  if (id.startsWith("f-") && Object.hasOwn(FLAGS, id.slice(2))) return FLAGS[id.slice(2)];
  if (id.startsWith("c-") && Object.hasOwn(FOODS, id.slice(2))) return FOODS[id.slice(2)];
  return null;
}
