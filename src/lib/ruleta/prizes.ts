/**
 * ruleta.paumartifelip.com (Pau, 24-12-2026): un árbol de Navidad con cinco regalos debajo (antes era una ruleta; la dirección
 * y las tablas conservan el nombre). Cada regalo lleva un cuento de Colorín Colorado o un vídeo de Pau; a los de Skool les puede salir el bono.
 * Los textos de los cuentos están en la base de datos (tabla ruleta_cuentos, scripts/ruleta-cuentos.mjs), nunca aquí:
 * el repositorio es público.
 */
export type Group = "skool" | "nuevo";

/** false = «Abre muy pronto»: no se piden datos ni se abre nada (salvo en ?prueba=1, que no guarda nada). */
export const OPEN = false;

export const BONUS = "20 $";
/** De cada cuántos regalos sale uno con el bono (0 = nunca). Como mucho uno por persona. */
export const BONUS_ONE_IN: Record<Group, number> = { skool: 8, nuevo: 0 };

/** Regalos por persona (Pau, 24-12-2026: cinco). */
export const GIFTS = 5;

/** Un cuento, un vídeo de Pau si lleva «video» (su código de YouTube), o el pase si lleva «pass» (la dirección para usarlo; vacía en la prueba). */
export type Story = { num: number; title: string; ref: string; body: string; video?: string; pass?: string };
/** De los cinco regalos, cuántos son vídeos (Pau, 24-12-2026). El resto, cuentos. */
export const VIDEOS_EACH = 2;
/** Vídeos públicos de su canal. Se guardan con su número: los nuevos, siempre al final. */
export const VIDEOS: Story[] = [
  ["g8KkjkvVHsI", "Google Antigravity: crea tu equipo de agentes de IA (paso a paso)"],
  ["sHkErgDuC7U", "Así funciona mi empresa con 53 empleados de IA"],
  ["nD5qvKbLjBI", "Qué son los minis de Google Gemini (tus nuevos empleados de IA)"],
  ["zXBoNCagkFo", "Cómo hacer vídeos con IA por pocos euros (tutorial completo)"],
  ["Tr1PoC6EoGk", "Una semana de reels con IA en unos minutos (sin cámara y con tu cara)"],
  ["VUme8be6JHE", "Google Pics: cambia el texto de cualquier foto (paso a paso)"],
  ["pzHNGBckiI4", "Google Gemini Habilidades (Skills): 50 nuevas que no conoces"],
  ["rQjaEciKElA", "Cómo crear un influencer con IA en 3 pasos (sin cámara)"],
  ["u-UAU8P-w10", "Cómo crear anuncios con IA para tu negocio (paso a paso)"],
  ["2TCVcFndXA4", "Qué son las Habilidades de Google Gemini (Skills)"],
  ["xUtWRFn8J2A", "Gemini en Google Forms: crea formularios en segundos"],
  ["HFnGVXsoNe0", "Cómo aparecer en el nuevo Google con IA"],
].map(([video, title], i) => ({ num: 1001 + i, title, ref: "", body: "", video }));

/**
 * El pase dorado: 7 días gratis en la escuela (Pau, 25-12-2026). Para PASSES personas en total, solo gente nueva (los de Skool ya
 * entran gratis para siempre) y uno por persona. La dirección lleva un código: se lee de la base de datos y solo se manda a quien le toca.
 */
export const PASS = 2001;
export const PASSES = 5;
/** De cada cuántos regalos sale un pase, mientras queden. */
export const PASS_ONE_IN = 20;

/** gift: qué caja del árbol es (0 a 4). */
export type Prize = { gift: number; bonus: boolean; story: Story | null };
export type Past = { group: Group; first: string; prizes: Prize[] };
