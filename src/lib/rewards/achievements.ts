import "server-only";
import { randomUUID } from "node:crypto";
import { db } from "@/lib/core/db";
import { schoolDay } from "@/lib/core/today";
import { levelFor } from "@/lib/rewards/levels";
import { balanceOf } from "@/lib/rewards/coins";
import { rankOf } from "@/lib/game/game-rank";
import { dayKey } from "@/lib/game/game";
import { FRAMES, type FrameId } from "@/lib/game/game-rules";
import { EXCLUSIVE_IDS, GAME_CHARACTERS, QUESTIONS } from "@/lib/game/vm-rules";
import { CONTINENTS } from "@/lib/game/world-rules";
import { BADGES } from "@/lib/rewards/card-designs";
import WORLD_DATA from "@/lib/game/world-data.json";

/** Los personajes exclusivos de temporada no cuentan para completar la colección. */
const EXCL_SQL = [...EXCLUSIVE_IDS].map((id) => `'${id}'`).join(", ");

/** Lo que se cuenta para los logros de un usuario. */
export type Stats = {
  lessons: number;
  lessonsToday: number;
  maxLessonsDay: number;
  courses: number;
  cards: number;
  posts: number;
  comments: number;
  likesReceived: number;
  likesGiven: number;
  maxLikesOne: number;
  streak: number;
  bestStreak: number;
  profileDone: boolean;
  onMap: boolean;
  nightOwl: boolean;
  quizzesPassed: number;
  quizzesPerfect: number;
  chests: number;
  weeklyWins: number;
  earlyBird: boolean;
  goldens: number;
  lucky: boolean;
  daysMember: number;
  daysActive: number;
  sunday: boolean;
  christmas: boolean;
  newYear: boolean;
  cinderella: boolean;
  // El juego
  games: number;
  wins: number;
  losses: number;
  retoWins: number;
  perfects: number;
  flash: number;
  zeros: number;
  maxGamesDay: number;
  insomnia: boolean;
  conquests: number;
  steals: number;
  defenses: number;
  clutch: number;
  tieDefenses: number;
  countries: number;
  continents: number;
  packsOpened: number;
  chars: number;
  charsComun: number;
  charsPlata: number;
  charsOro: number;
  cities: number;
  shopBuys: number;
  duo: boolean;
  level: number;
  coinsNow: number;
};

/** Lo que da un logro además de monedas. Nada que rompa el juego: sobres, un protector, ataques de hoy o algo para lucir. */
export type Gift = { packs?: number; gold?: number; protector?: number; extra?: number; badge?: string; frame?: FrameId };

export type Achievement = {
  code: string;
  emoji: string;
  name: string;
  desc: string;
  /** Monedas que da. */
  xp: number;
  tier: "bronce" | "plata" | "oro" | "diamante";
  /** Lo que da además de monedas. */
  gift?: Gift;
  /** progreso actual y objetivo (para la barra) */
  progress: (s: Stats) => [number, number];
  /** Logro secreto: sale como «???» hasta conseguirlo. */
  secret?: boolean;
  /** Huevo de pascua que se descubre en el navegador (lo da foundEgg, no el cálculo de estadísticas). */
  egg?: boolean;
};

const n = (get: (s: Stats) => number, goal: number) => (s: Stats): [number, number] => [Math.min(get(s), goal), goal];
const b = (get: (s: Stats) => boolean) => (s: Stats): [number, number] => [get(s) ? 1 : 0, 1];
const egg = b(() => false);

const TOTAL = (t: string) => GAME_CHARACTERS.filter((c) => c.tier === t).length;
const CONTINENT_COUNT = Object.keys(CONTINENTS).length;

/** «1 sobre + 1 protector de racha + insignia Astuto». */
export function giftText(g?: Gift) {
  if (!g) return "";
  const out: string[] = [];
  if (g.packs) out.push(g.packs === 1 ? "1 sobre" : `${g.packs} sobres`);
  if (g.gold) out.push(g.gold === 1 ? "1 sobre dorado" : `${g.gold} sobres dorados`);
  if (g.protector) out.push(g.protector === 1 ? "1 protector de racha" : `${g.protector} protectores de racha`);
  if (g.extra) out.push(g.extra === 1 ? "1 ataque extra hoy" : `${g.extra} ataques extra hoy`);
  if (g.badge) out.push(`insignia «${BADGES[g.badge]?.name ?? g.badge}»`);
  if (g.frame) out.push(FRAMES[g.frame]?.name.toLowerCase() ?? g.frame);
  return out.join(" + ");
}

// Catálogo de logros. Para añadir uno nuevo basta con escribirlo aquí (y, si es un huevo, ponerle su truco en EasterEggs).
export const ACHIEVEMENTS: Achievement[] = [
  // ---------- Aprender ----------
  { code: "primer-paso", emoji: "👣", name: "Primer paso", desc: "Completa tu primera lección", xp: 5, tier: "bronce", progress: n((s) => s.lessons, 1) },
  { code: "aprendiz-voraz", emoji: "📚", name: "Aprendiz voraz", desc: "Completa 25 lecciones", xp: 20, tier: "plata", gift: { packs: 1 }, progress: n((s) => s.lessons, 25) },
  { code: "devoralecciones", emoji: "🧠", name: "Devoralecciones", desc: "Completa 100 lecciones", xp: 60, tier: "oro", gift: { packs: 2 }, progress: n((s) => s.lessons, 100) },
  { code: "biblioteca", emoji: "📖", name: "Biblioteca andante", desc: "Completa 250 lecciones", xp: 120, tier: "diamante", gift: { gold: 1 }, progress: n((s) => s.lessons, 250) },
  { code: "enciclopedia", emoji: "🏛️", name: "Enciclopedia", desc: "Completa 500 lecciones", xp: 250, tier: "diamante", gift: { frame: "sabio", gold: 1 }, progress: n((s) => s.lessons, 500) },
  { code: "maraton", emoji: "🏃", name: "Maratón", desc: "Completa 5 lecciones en un mismo día", xp: 15, tier: "plata", progress: n((s) => s.lessonsToday, 5) },
  { code: "graduado", emoji: "🎓", name: "Graduado", desc: "Termina un curso entero", xp: 15, tier: "plata", gift: { packs: 1 }, progress: n((s) => s.courses, 1) },
  { code: "triple-corona", emoji: "👑", name: "Triple corona", desc: "Termina 3 cursos", xp: 40, tier: "oro", gift: { packs: 2 }, progress: n((s) => s.courses, 3) },
  { code: "erudito", emoji: "🦉", name: "Erudito", desc: "Termina 10 cursos", xp: 120, tier: "diamante", gift: { gold: 1 }, progress: n((s) => s.courses, 10) },
  { code: "doctorado", emoji: "📜", name: "Doctorado", desc: "Termina 25 cursos", xp: 300, tier: "diamante", gift: { gold: 2 }, progress: n((s) => s.courses, 25) },
  { code: "primer-test", emoji: "✅", name: "Examen superado", desc: "Aprueba tu primer test de una lección", xp: 5, tier: "bronce", progress: n((s) => s.quizzesPassed, 1) },
  { code: "examinador", emoji: "📝", name: "Examinador", desc: "Aprueba 50 tests", xp: 40, tier: "oro", gift: { packs: 1 }, progress: n((s) => s.quizzesPassed, 50) },
  { code: "perfeccionista", emoji: "🎯", name: "Perfeccionista", desc: "Saca un pleno en 10 tests", xp: 30, tier: "oro", progress: n((s) => s.quizzesPerfect, 10) },
  { code: "mente-brillante", emoji: "💡", name: "Mente brillante", desc: "Saca un pleno en 50 tests", xp: 100, tier: "diamante", gift: { badge: "cerebro", packs: 1 }, progress: n((s) => s.quizzesPerfect, 50) },
  { code: "cofre-1", emoji: "🎁", name: "Cazatesoros", desc: "Abre tu primer cofre diario", xp: 5, tier: "bronce", progress: n((s) => s.chests, 1) },
  { code: "cofre-30", emoji: "💰", name: "Pirata de la IA", desc: "Abre 30 cofres diarios", xp: 60, tier: "oro", gift: { packs: 1 }, progress: n((s) => s.chests, 30) },
  { code: "cofre-100", emoji: "🏴‍☠️", name: "Capitán pirata", desc: "Abre 100 cofres diarios", xp: 120, tier: "diamante", gift: { badge: "pirata" }, progress: n((s) => s.chests, 100) },
  { code: "reto-1", emoji: "🏁", name: "Retador", desc: "Completa una misión de la semana", xp: 10, tier: "plata", progress: n((s) => s.weeklyWins, 1) },
  { code: "reto-10", emoji: "🏆", name: "Campeón de retos", desc: "Completa 10 misiones de la semana", xp: 100, tier: "diamante", gift: { packs: 2 }, progress: n((s) => s.weeklyWins, 10) },

  // ---------- Coleccionar ----------
  { code: "coleccionista", emoji: "🎴", name: "Coleccionista", desc: "Consigue 5 cromos del álbum", xp: 25, tier: "plata", progress: n((s) => s.cards, 5) },
  { code: "album-lleno", emoji: "🏆", name: "Medio álbum", desc: "Consigue 25 cromos del álbum", xp: 100, tier: "diamante", gift: { gold: 1 }, progress: n((s) => s.cards, 25) },
  { code: "abrecajas", emoji: "🎁", name: "Abrecajas", desc: "Abre 10 sobres", xp: 10, tier: "bronce", progress: n((s) => s.packsOpened, 10) },
  { code: "sobres-100", emoji: "📦", name: "Adicto a los sobres", desc: "Abre 100 sobres", xp: 50, tier: "oro", gift: { gold: 1 }, progress: n((s) => s.packsOpened, 100) },
  { code: "plantilla", emoji: "🃏", name: "Plantilla", desc: "Consigue 10 personajes distintos del juego", xp: 20, tier: "plata", gift: { packs: 1 }, progress: n((s) => s.chars, 10) },
  { code: "toque-dorado", emoji: "🌟", name: "Toque dorado", desc: "Consigue tu primer personaje Oro", xp: 20, tier: "plata", progress: n((s) => s.charsOro, 1) },
  { code: "lluvia-oro", emoji: "💫", name: "Lluvia de oro", desc: "Consigue 5 personajes Oro", xp: 60, tier: "oro", gift: { extra: 2 }, progress: n((s) => s.charsOro, 5) },
  { code: "todos-personajes", emoji: "👑", name: "Colección completa", desc: `Consigue los ${GAME_CHARACTERS.length} personajes del juego`, xp: 300, tier: "diamante", gift: { frame: "leyenda", gold: 1 }, progress: n((s) => s.chars, GAME_CHARACTERS.length) },

  // ---------- El mapa ----------
  { code: "primer-viaje", emoji: "🗺️", name: "Primer viaje", desc: "Juega tu primera partida en el mapa", xp: 5, tier: "bronce", progress: n((s) => s.games, 1) },
  { code: "viajero", emoji: "🎮", name: "Viajero frecuente", desc: "Juega 25 partidas", xp: 15, tier: "plata", gift: { packs: 1 }, progress: n((s) => s.games, 25) },
  { code: "millas", emoji: "✈️", name: "Millas acumuladas", desc: "Juega 100 partidas", xp: 40, tier: "oro", gift: { packs: 2 }, progress: n((s) => s.games, 100) },
  { code: "pasaporte-gastado", emoji: "🌐", name: "Pasaporte gastado", desc: "Juega 500 partidas", xp: 120, tier: "diamante", gift: { gold: 1, frame: "aurora" }, progress: n((s) => s.games, 500) },
  { code: "ganador", emoji: "🏅", name: "Ganador", desc: "Gana 10 partidas", xp: 15, tier: "plata", gift: { extra: 1 }, progress: n((s) => s.wins, 10) },
  { code: "conquistador", emoji: "🥇", name: "Conquistador", desc: "Gana 50 partidas", xp: 40, tier: "oro", gift: { packs: 2 }, progress: n((s) => s.wins, 50) },
  { code: "imbatible", emoji: "🏆", name: "Imbatible", desc: "Gana 200 partidas", xp: 120, tier: "diamante", gift: { gold: 1, badge: "trofeo" }, progress: n((s) => s.wins, 200) },
  { code: "cinco-de-cinco", emoji: "💯", name: "Cinco de cinco", desc: `Acierta las ${QUESTIONS} preguntas de una partida`, xp: 10, tier: "bronce", progress: n((s) => s.perfects, 1) },
  { code: "francotirador", emoji: "🎯", name: "Francotirador", desc: "Haz 25 partidas perfectas", xp: 50, tier: "oro", gift: { packs: 2 }, progress: n((s) => s.perfects, 25) },
  { code: "se-aprende", emoji: "🌱", name: "Se aprende perdiendo", desc: "Pierde 25 partidas (también cuenta)", xp: 10, tier: "bronce", gift: { extra: 1 }, progress: n((s) => s.losses, 25) },
  { code: "primer-asalto", emoji: "⚔️", name: "Primer asalto", desc: "Gana tu primer reto a otro equipo", xp: 10, tier: "plata", gift: { packs: 1 }, progress: n((s) => s.retoWins, 1) },
  { code: "azote", emoji: "🗡️", name: "Azote de equipos", desc: "Gana 25 retos", xp: 60, tier: "oro", gift: { gold: 1 }, progress: n((s) => s.retoWins, 25) },
  { code: "golpe-final", emoji: "🚩", name: "Golpe final", desc: "Da la victoria que hace un país vuestro", xp: 15, tier: "plata", gift: { packs: 1 }, progress: n((s) => s.conquests, 1) },
  { code: "pintor", emoji: "🎨", name: "Pintor del mapa", desc: "Da el golpe final en 10 países", xp: 50, tier: "oro", gift: { packs: 1, protector: 1 }, progress: n((s) => s.conquests, 10) },
  { code: "guante-blanco", emoji: "🦊", name: "Guante blanco", desc: "Quítale un país a otro equipo con tu golpe final", xp: 30, tier: "oro", gift: { badge: "astuto" }, progress: n((s) => s.steals, 1) },
  { code: "aqui-no", emoji: "🛡️", name: "Aquí no se pasa", desc: "Gana una defensa", xp: 10, tier: "bronce", gift: { protector: 1 }, progress: n((s) => s.defenses, 1) },
  { code: "muro", emoji: "🏰", name: "Muro de piedra", desc: "Gana 20 defensas", xp: 60, tier: "oro", gift: { frame: "obsidiana" }, progress: n((s) => s.defenses, 20) },
  { code: "turista", emoji: "🧳", name: "Turista", desc: "Juega en 10 países distintos", xp: 10, tier: "bronce", progress: n((s) => s.countries, 10) },
  { code: "trotamundos", emoji: "🧭", name: "Trotamundos", desc: "Juega en 50 países distintos", xp: 30, tier: "plata", gift: { packs: 1 }, progress: n((s) => s.countries, 50) },
  { code: "vuelta-al-mundo", emoji: "🌍", name: "La vuelta al mundo", desc: "Juega en 120 países distintos", xp: 200, tier: "diamante", gift: { gold: 2, badge: "brujula" }, progress: n((s) => s.countries, 120) },
  { code: "seis-continentes", emoji: "🗾", name: "Todos los continentes", desc: `Juega en los ${CONTINENT_COUNT} continentes`, xp: 40, tier: "oro", gift: { packs: 2 }, progress: n((s) => s.continents, CONTINENT_COUNT) },
  { code: "alcalde", emoji: "🏙️", name: "Alcalde", desc: "Compra tu primera ciudad", xp: 15, tier: "plata", progress: n((s) => s.cities, 1) },
  { code: "magnate", emoji: "🌆", name: "Magnate", desc: "Ten 10 ciudades", xp: 60, tier: "oro", gift: { packs: 2 }, progress: n((s) => s.cities, 10) },
  { code: "buen-cliente", emoji: "🛍️", name: "Buen cliente", desc: "Haz 10 compras en la tienda del juego", xp: 20, tier: "plata", gift: { packs: 1 }, progress: n((s) => s.shopBuys, 10) },
  { code: "hucha", emoji: "🐷", name: "Hucha llena", desc: "Ten 1.000 monedas a la vez", xp: 25, tier: "oro", gift: { badge: "hucha" }, progress: n((s) => s.coinsNow, 1000) },
  { code: "nivel-10", emoji: "🛂", name: "Sello en el pasaporte", desc: "Llega al nivel 10", xp: 10, tier: "bronce", progress: n((s) => s.level, 10) },
  { code: "nivel-50", emoji: "🧳", name: "Medio camino", desc: "Llega al nivel 50", xp: 80, tier: "oro", gift: { gold: 1 }, progress: n((s) => s.level, 50) },
  { code: "nivel-100", emoji: "🌌", name: "Ciudadano del mundo", desc: "Llega al nivel 100", xp: 500, tier: "diamante", gift: { gold: 2, frame: "estelar" }, progress: n((s) => s.level, 100) },
  { code: "una-y-carne", emoji: "🤝", name: "Uña y carne", desc: "Ten una racha en pareja con alguien de tu equipo", xp: 15, tier: "plata", gift: { protector: 1 }, progress: b((s) => s.duo) },

  // ---------- Constancia ----------
  { code: "racha-3", emoji: "🔥", name: "En llamas", desc: "Entra 3 días seguidos", xp: 5, tier: "bronce", progress: n((s) => s.bestStreak, 3) },
  { code: "racha-7", emoji: "⚡", name: "Semana perfecta", desc: "Entra 7 días seguidos", xp: 15, tier: "plata", progress: n((s) => s.bestStreak, 7) },
  { code: "racha-14", emoji: "🔥", name: "Dos semanas", desc: "Entra 14 días seguidos", xp: 20, tier: "plata", gift: { protector: 1 }, progress: n((s) => s.bestStreak, 14) },
  { code: "racha-30", emoji: "🌋", name: "Imparable", desc: "Entra 30 días seguidos", xp: 60, tier: "oro", gift: { packs: 1 }, progress: n((s) => s.bestStreak, 30) },
  { code: "racha-60", emoji: "☄️", name: "Sin frenos", desc: "Entra 60 días seguidos", xp: 80, tier: "oro", gift: { protector: 1, packs: 1 }, progress: n((s) => s.bestStreak, 60) },
  { code: "racha-100", emoji: "💎", name: "Leyenda de la constancia", desc: "Entra 100 días seguidos", xp: 200, tier: "diamante", gift: { gold: 1 }, progress: n((s) => s.bestStreak, 100) },
  { code: "racha-200", emoji: "🌞", name: "Ni un día sin IA", desc: "Entra 200 días seguidos", xp: 250, tier: "diamante", gift: { gold: 1, protector: 1 }, progress: n((s) => s.bestStreak, 200) },
  { code: "racha-365", emoji: "♾️", name: "Un año entero", desc: "Entra 365 días seguidos", xp: 500, tier: "diamante", gift: { gold: 2, frame: "eterno" }, progress: n((s) => s.bestStreak, 365) },
  { code: "habitual", emoji: "📅", name: "Habitual", desc: "Entra 50 días distintos", xp: 20, tier: "plata", progress: n((s) => s.daysActive, 50) },
  { code: "de-la-casa", emoji: "🏠", name: "De la casa", desc: "Entra 200 días distintos", xp: 80, tier: "oro", gift: { frame: "veterano" }, progress: n((s) => s.daysActive, 200) },
  { code: "buho", emoji: "🦉", name: "Búho nocturno", desc: "Completa una lección entre las 0 h y las 5 h", xp: 5, tier: "bronce", progress: b((s) => s.nightOwl) },

  // ---------- Comunidad ----------
  { code: "rompehielos", emoji: "👋", name: "Rompehielos", desc: "Escribe tu primera publicación", xp: 5, tier: "bronce", progress: n((s) => s.posts, 1) },
  { code: "escritor", emoji: "✍️", name: "Escritor", desc: "Escribe 10 publicaciones", xp: 20, tier: "plata", progress: n((s) => s.posts, 10) },
  { code: "columnista", emoji: "📰", name: "Columnista", desc: "Escribe 50 publicaciones", xp: 60, tier: "oro", gift: { packs: 1 }, progress: n((s) => s.posts, 50) },
  { code: "conversador", emoji: "💬", name: "Conversador", desc: "Escribe 10 comentarios", xp: 10, tier: "bronce", progress: n((s) => s.comments, 10) },
  { code: "alma-comunidad", emoji: "🤝", name: "Alma de la comunidad", desc: "Escribe 100 comentarios", xp: 50, tier: "oro", gift: { packs: 1 }, progress: n((s) => s.comments, 100) },
  { code: "tertuliano", emoji: "🗣️", name: "Tertuliano", desc: "Escribe 500 comentarios", xp: 120, tier: "diamante", gift: { gold: 1 }, progress: n((s) => s.comments, 500) },
  { code: "generoso", emoji: "💛", name: "Generoso", desc: "Da 20 «me gusta» a otros", xp: 10, tier: "bronce", progress: n((s) => s.likesGiven, 20) },
  { code: "corazon", emoji: "❤️", name: "Corazón enorme", desc: "Da 200 «me gusta» a otros", xp: 30, tier: "oro", gift: { protector: 1 }, progress: n((s) => s.likesGiven, 200) },
  { code: "popular", emoji: "🌟", name: "Popular", desc: "Recibe 10 «me gusta»", xp: 10, tier: "plata", progress: n((s) => s.likesReceived, 10) },
  { code: "influencer", emoji: "🚀", name: "Influencer", desc: "Recibe 100 «me gusta»", xp: 50, tier: "oro", gift: { packs: 1 }, progress: n((s) => s.likesReceived, 100) },
  { code: "estrella", emoji: "✨", name: "Estrella de la comunidad", desc: "Recibe 500 «me gusta»", xp: 150, tier: "diamante", gift: { frame: "estelar" }, progress: n((s) => s.likesReceived, 500) },
  { code: "viral", emoji: "📣", name: "Viral", desc: "Una publicación o comentario tuyo con 20 «me gusta»", xp: 40, tier: "oro", gift: { packs: 1 }, progress: n((s) => s.maxLikesOne, 20) },
  { code: "presentado", emoji: "🪪", name: "Bien presentado", desc: "Pon foto y «sobre mí» en tu perfil", xp: 5, tier: "bronce", progress: b((s) => s.profileDone) },
  { code: "en-el-mapa", emoji: "📍", name: "En el mapa", desc: "Ponte en el mapa de la comunidad", xp: 5, tier: "bronce", progress: b((s) => s.onMap) },

  // ---------- Secretos: no se dice cómo se consiguen hasta tenerlos ----------
  { code: "midas", emoji: "✨", name: "Toque de Midas", desc: "Te salió una lección dorada", xp: 10, tier: "oro", secret: true, progress: n((s) => s.goldens, 1) },
  { code: "rey-midas", emoji: "👑", name: "Rey Midas", desc: "Has encontrado 5 lecciones doradas", xp: 40, tier: "diamante", secret: true, gift: { frame: "midas" }, progress: n((s) => s.goldens, 5) },
  { code: "trebol", emoji: "🍀", name: "Trébol de cuatro hojas", desc: "Entraste justo el día de suerte que te tocaba (1 entre 150)", xp: 15, tier: "oro", secret: true, gift: { gold: 1 }, progress: b((s) => s.lucky) },
  { code: "madrugador", emoji: "🌅", name: "Madrugador", desc: "Completaste una lección entre las 5 y las 7 de la mañana", xp: 5, tier: "plata", secret: true, progress: b((s) => s.earlyBird) },
  { code: "aniversario", emoji: "🎂", name: "Un año juntos", desc: "Cumpliste un año en la comunidad", xp: 30, tier: "diamante", secret: true, gift: { gold: 1 }, progress: b((s) => s.daysMember >= 365) },
  { code: "dos-anos", emoji: "🎉", name: "Dos años juntos", desc: "Cumpliste dos años en la comunidad", xp: 60, tier: "diamante", secret: true, gift: { gold: 2 }, progress: b((s) => s.daysMember >= 730) },
  { code: "relampago", emoji: "🌩️", name: "Relámpago", desc: "Partida perfecta respondiendo cada pregunta en menos de 2 segundos", xp: 50, tier: "diamante", secret: true, gift: { badge: "relampago", packs: 1 }, progress: n((s) => s.flash, 1) },
  { code: "cero", emoji: "🥚", name: "Cero patatero", desc: "Terminaste una partida sin acertar ni una. ¡La próxima irá mejor!", xp: 5, tier: "bronce", secret: true, gift: { extra: 1 }, progress: n((s) => s.zeros, 1) },
  { code: "al-limite", emoji: "⏳", name: "En el último minuto", desc: "Ganaste una defensa en su última hora", xp: 30, tier: "oro", secret: true, gift: { protector: 1 }, progress: n((s) => s.clutch, 1) },
  { code: "empate", emoji: "⚖️", name: "Empate técnico", desc: "Defendiste un país empatando a puntos (en empate gana quien defiende)", xp: 25, tier: "oro", secret: true, gift: { packs: 1 }, progress: n((s) => s.tieDefenses, 1) },
  { code: "una-mas", emoji: "🎰", name: "Una más y lo dejo", desc: "Jugaste 6 partidas en un mismo día", xp: 15, tier: "plata", secret: true, gift: { extra: 1 }, progress: n((s) => s.maxGamesDay, 6) },
  { code: "insomnio", emoji: "🌙", name: "Insomnio", desc: "Jugaste una partida entre las 3 y las 5 de la madrugada", xp: 10, tier: "plata", secret: true, progress: b((s) => s.insomnia) },
  { code: "cenicienta", emoji: "👠", name: "Cenicienta", desc: "Completaste una lección justo a medianoche (entre las 0:00 y las 0:05)", xp: 15, tier: "oro", secret: true, gift: { badge: "cenicienta" }, progress: b((s) => s.cinderella) },
  { code: "domingo", emoji: "☀️", name: "Domingo de estudio", desc: "Completaste una lección en domingo", xp: 5, tier: "bronce", secret: true, progress: b((s) => s.sunday) },
  { code: "nochebuena", emoji: "🎄", name: "Navidad con IA", desc: "Completaste una lección el 24 o el 25 de diciembre", xp: 30, tier: "oro", secret: true, gift: { frame: "navidad" }, progress: b((s) => s.christmas) },
  { code: "ano-nuevo", emoji: "🎆", name: "Año nuevo, IA nueva", desc: "Completaste una lección el 1 de enero", xp: 30, tier: "oro", secret: true, gift: { packs: 2 }, progress: b((s) => s.newYear) },
  { code: "atracon", emoji: "🍿", name: "Atracón", desc: "Completaste 10 lecciones en un mismo día", xp: 30, tier: "oro", secret: true, gift: { packs: 1 }, progress: n((s) => s.maxLessonsDay, 10) },
  { code: "todos-normales", emoji: "⚪", name: "Ni uno suelto", desc: "Tienes todos los personajes Normales", xp: 20, tier: "plata", secret: true, gift: { packs: 1 }, progress: n((s) => s.charsComun, TOTAL("comun")) },
  { code: "todos-plata", emoji: "🥈", name: "Plata de ley", desc: "Tienes todos los personajes Plata", xp: 50, tier: "oro", secret: true, gift: { gold: 1 }, progress: n((s) => s.charsPlata, TOTAL("plata")) },
  { code: "todos-oro", emoji: "🥇", name: "Rey del oro", desc: "Tienes todos los personajes Oro", xp: 150, tier: "diamante", secret: true, gift: { frame: "midas", gold: 1 }, progress: n((s) => s.charsOro, TOTAL("oro")) },
  { code: "robin-hood", emoji: "🏹", name: "Robin Hood", desc: "Le quitaste 10 países a otros equipos con tu golpe final", xp: 60, tier: "diamante", secret: true, gift: { badge: "arco" }, progress: n((s) => s.steals, 10) },
  { code: "bolsillos", emoji: "🪙", name: "Bolsillos vacíos", desc: "Te quedaste a 0 monedas después de jugar. Toma, para empezar", xp: 15, tier: "bronce", secret: true, progress: b((s) => s.coinsNow === 0 && s.games > 0) },

  // ---------- Huevos de pascua: se descubren en la web ----------
  { code: "konami", emoji: "🕹️", name: "Código secreto", desc: "Escribiste el código de los videojuegos: ↑ ↑ ↓ ↓ ← → ← → B A", xp: 10, tier: "oro", secret: true, egg: true, gift: { packs: 1 }, progress: egg },
  { code: "curioso", emoji: "🔍", name: "Curioso de verdad", desc: "Pulsaste el logo 7 veces seguidas para ver qué pasaba", xp: 5, tier: "plata", secret: true, egg: true, progress: egg },
  { code: "once-once", emoji: "🌠", name: "Pide un deseo", desc: "Estabas en la web justo a las 11:11", xp: 5, tier: "plata", secret: true, egg: true, gift: { packs: 1 }, progress: egg },
  { code: "autoestopista", emoji: "🌌", name: "Autoestopista galáctico", desc: "Buscaste el sentido de la vida, el universo y todo lo demás", xp: 5, tier: "plata", secret: true, egg: true, progress: egg },
  { code: "fiesta", emoji: "🎉", name: "¡Fiesta!", desc: "Escribiste «fiesta» con el teclado", xp: 5, tier: "bronce", secret: true, egg: true, progress: egg },
  { code: "abracadabra", emoji: "🪄", name: "Abracadabra", desc: "Escribiste la palabra mágica con el teclado", xp: 10, tier: "plata", secret: true, egg: true, gift: { badge: "varita" }, progress: egg },
  { code: "hola-pau", emoji: "👋", name: "Hola, Pau", desc: "Escribiste el nombre del profe con el teclado", xp: 5, tier: "bronce", secret: true, egg: true, progress: egg },
  { code: "hora-bruja", emoji: "🦇", name: "Hora bruja", desc: "Estabas en la web a las 3:33 de la madrugada", xp: 20, tier: "oro", secret: true, egg: true, gift: { badge: "murcielago" }, progress: egg },
  { code: "martes-13", emoji: "🐈‍⬛", name: "Martes 13", desc: "Entraste un martes 13 sin miedo a nada", xp: 15, tier: "oro", secret: true, egg: true, gift: { badge: "gatonegro", packs: 1 }, progress: egg },
  { code: "dia-pi", emoji: "🥧", name: "Día de Pi", desc: "Entraste el 14 de marzo (3,14…)", xp: 10, tier: "plata", secret: true, egg: true, progress: egg },
  { code: "uvas", emoji: "🍇", name: "Las uvas", desc: "Estabas en la web el 31 de diciembre a las 23:59", xp: 40, tier: "diamante", secret: true, egg: true, gift: { badge: "uvas", gold: 1 }, progress: egg },
  { code: "contando", emoji: "🧮", name: "Contando monedas", desc: "Pulsaste 10 veces seguidas tus monedas, por si había más", xp: 5, tier: "bronce", secret: true, egg: true, progress: egg },
  { code: "escapista", emoji: "🚪", name: "Escapista", desc: "Pulsaste la tecla Esc 10 veces seguidas", xp: 5, tier: "bronce", secret: true, egg: true, progress: egg },
  { code: "normas", emoji: "📜", name: "Me he leído las normas", desc: "Llegaste hasta el final de «Cómo se juega»", xp: 10, tier: "bronce", secret: true, egg: true, gift: { packs: 1 }, progress: egg },
  { code: "perdido", emoji: "🧭", name: "Perdido en el mapa", desc: "Encontraste una página que no existe", xp: 5, tier: "bronce", secret: true, egg: true, progress: egg },
];

/** Huevos que se pueden descubrir desde el navegador. */
export const EGG_CODES = new Set(ACHIEVEMENTS.filter((a) => a.egg).map((a) => a.code));

/** Día de suerte: 1 de cada 150 días, distinto para cada persona y fijo (no cambia al recargar). */
export function isLuckyDay(userId: string, day = new Date().toISOString().slice(0, 10)) {
  let h = 2166136261;
  for (const ch of `${userId}:${day}:trebol`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return (h >>> 0) % 150 === 0;
}


// ---------- Rachas ----------

function dayDiff(a: string, b: string) {
  return Math.round((Date.parse(a) - Date.parse(b)) / 864e5);
}

/** Racha actual (cuenta si hoy o ayer hubo actividad) y mejor racha histórica. */
export async function streakOf(userId: string): Promise<{ current: number; best: number; days: string[] }> {
  const days = (await db.prepare("SELECT day FROM user_days WHERE user_id = ? ORDER BY day DESC LIMIT 400").all(userId) as { day: string }[]).map(
    (r) => r.day
  );
  const today = schoolDay();
  let current = 0;
  if (days.length && dayDiff(today, days[0]) <= 1) {
    current = 1;
    for (let i = 1; i < days.length && dayDiff(days[i - 1], days[i]) === 1; i++) current++;
  }
  let best = 0;
  let run = 0;
  for (let i = 0; i < days.length; i++) {
    run = i > 0 && dayDiff(days[i - 1], days[i]) === 1 ? run + 1 : 1;
    best = Math.max(best, run);
  }
  return { current, best, days };
}

// ---------- Cálculo ----------

const CONTINENT_OF = new Map((WORLD_DATA as { id: string; c: string }[]).map((c) => [c.id, c.c]));
/** La hora en España (aprox.) de una fecha guardada en UTC. */
const LOCAL = (col: string) => `(${col}::timestamp + interval '1 hour')`;
const GAME = "user_id = ?1 AND status = 'terminado' AND kind <> 'guiado'";

export async function statsOf(userId: string): Promise<Stats> {
  const q = async <T>(sql: string, ...p: string[]) => await db.prepare(sql).get(...p) as T;
  // Todo a la vez: los recuentos, el juego, la racha, el nivel y las monedas.
  const [c, g, s, places, rank, coinsNow] = await Promise.all([
    q<Record<string, number>>(
      `SELECT
      (SELECT COUNT(*) FROM lesson_progress WHERE user_id = ?1) AS lessons,
      (SELECT COUNT(*) FROM lesson_progress WHERE user_id = ?1 AND sqldate(completed_at) = sqldate('now')) AS "lessonsToday",
      (SELECT COALESCE(MAX(k), 0) FROM (SELECT COUNT(*) AS k FROM lesson_progress WHERE user_id = ?1 GROUP BY sqldate(completed_at)) x) AS "maxLessonsDay",
      (SELECT COUNT(*) FROM user_cards uc JOIN cards k ON k.id = uc.card_id WHERE uc.user_id = ?1 AND k.course_id IS NOT NULL AND uc.earned_at IS NOT NULL) AS courses,
      (SELECT COUNT(*) FROM user_cards u JOIN cards k ON k.id = u.card_id WHERE u.user_id = ?1 AND (k.course_id IS NOT NULL OR k.season IS NOT NULL)) AS cards,
      (SELECT COUNT(*) FROM posts WHERE user_id = ?1) AS posts,
      (SELECT COUNT(*) FROM comments WHERE user_id = ?1) AS comments,
      (SELECT COUNT(*) FROM likes WHERE author_id = ?1) AS "likesReceived",
      (SELECT COUNT(*) FROM likes WHERE user_id = ?1) AS "likesGiven",
      (SELECT COALESCE(MAX(k), 0) FROM (SELECT COUNT(*) AS k FROM likes WHERE author_id = ?1 GROUP BY kind, target_id) x) AS "maxLikesOne",
      (SELECT COUNT(*) FROM lesson_progress WHERE user_id = ?1 AND EXTRACT(HOUR FROM ${LOCAL("completed_at")})::int < 5) AS "nightOwl",
      (SELECT COUNT(*) FROM lesson_progress WHERE user_id = ?1 AND EXTRACT(HOUR FROM ${LOCAL("completed_at")})::int BETWEEN 5 AND 6) AS "earlyBird",
      (SELECT COUNT(*) FROM lesson_progress WHERE user_id = ?1 AND EXTRACT(HOUR FROM ${LOCAL("completed_at")})::int = 0 AND EXTRACT(MINUTE FROM ${LOCAL("completed_at")})::int < 5) AS cinderella,
      (SELECT COUNT(*) FROM lesson_progress WHERE user_id = ?1 AND EXTRACT(DOW FROM ${LOCAL("completed_at")})::int = 0) AS sunday,
      (SELECT COUNT(*) FROM lesson_progress WHERE user_id = ?1 AND to_char(${LOCAL("completed_at")}, 'MM-DD') IN ('12-24', '12-25')) AS christmas,
      (SELECT COUNT(*) FROM lesson_progress WHERE user_id = ?1 AND to_char(${LOCAL("completed_at")}, 'MM-DD') = '01-01') AS "newYear",
      (SELECT (avatar IS NOT NULL AND length(trim(COALESCE(bio, ''))) > 0) FROM users WHERE id = ?1) AS "profileDone",
      (SELECT lat IS NOT NULL FROM users WHERE id = ?1) AS "onMap",
      (SELECT COUNT(*) FROM quiz_results WHERE user_id = ?1 AND xp >= 3) AS "quizzesPassed",
      (SELECT COUNT(*) FROM quiz_results WHERE user_id = ?1 AND best_score = total) AS "quizzesPerfect",
      (SELECT COUNT(*) FROM rewards WHERE user_id = ?1 AND kind = 'daily') AS chests,
      (SELECT COUNT(*) FROM rewards WHERE user_id = ?1 AND kind = 'weekly') AS "weeklyWins",
      (SELECT COUNT(*) FROM rewards WHERE user_id = ?1 AND kind = 'golden') AS goldens,
      (SELECT COUNT(*) FROM user_days WHERE user_id = ?1) AS "daysActive",
      (SELECT FLOOR(EXTRACT(EPOCH FROM (now() AT TIME ZONE 'UTC' - created_at::timestamp)) / 86400)::int FROM users WHERE id = ?1) AS "daysMember"`,
      userId,
    ),
    q<Record<string, number>>(
      `SELECT
      (SELECT COUNT(*) FROM vm_attacks WHERE ${GAME}) AS games,
      (SELECT COUNT(*) FROM vm_attacks WHERE ${GAME} AND won = 1) AS wins,
      (SELECT COUNT(*) FROM vm_attacks WHERE ${GAME} AND won = 0) AS losses,
      (SELECT COUNT(*) FROM vm_attacks WHERE ${GAME} AND kind = 'reto' AND won = 1) AS "retoWins",
      (SELECT COUNT(*) FROM vm_attacks WHERE ${GAME} AND hits = ${QUESTIONS}) AS perfects,
      (SELECT COUNT(*) FROM vm_attacks WHERE ${GAME} AND hits = ${QUESTIONS} AND score >= ${QUESTIONS * 145}) AS flash,
      (SELECT COUNT(*) FROM vm_attacks WHERE ${GAME} AND hits = 0) AS zeros,
      (SELECT COALESCE(MAX(k), 0) FROM (SELECT COUNT(*) AS k FROM vm_attacks WHERE user_id = ?1 AND kind <> 'guiado' GROUP BY day) x) AS "maxGamesDay",
      (SELECT COUNT(*) FROM vm_attacks WHERE user_id = ?1 AND kind <> 'guiado' AND EXTRACT(HOUR FROM ${LOCAL("created_at")})::int BETWEEN 3 AND 4) AS insomnia,
      (SELECT COUNT(*) FROM vm_log WHERE user_id = ?1 AND kind IN ('conquista', 'robo')) AS conquests,
      (SELECT COUNT(*) FROM vm_log WHERE user_id = ?1 AND kind = 'robo') AS steals,
      (SELECT COUNT(*) FROM vm_log WHERE user_id = ?1 AND kind = 'defensa') AS defenses,
      (SELECT COUNT(*) FROM vm_attacks WHERE def_by = ?1 AND won = 0 AND deadline IS NOT NULL AND finished_at IS NOT NULL
         AND deadline::timestamp - finished_at::timestamp < interval '1 hour') AS clutch,
      (SELECT COUNT(*) FROM vm_attacks WHERE def_by = ?1 AND won = 0 AND def_score IS NOT NULL AND def_score = score) AS "tieDefenses",
      (SELECT COUNT(*) FROM vm_packs WHERE user_id = ?1 AND opened_at IS NOT NULL) AS "packsOpened",
      (SELECT COUNT(*) FROM user_cards uc JOIN cards k ON k.id = uc.card_id WHERE uc.user_id = ?1 AND k.id LIKE 'esp-%' AND k.id NOT IN (${EXCL_SQL})) AS chars,
      (SELECT COUNT(*) FROM user_cards uc JOIN cards k ON k.id = uc.card_id WHERE uc.user_id = ?1 AND k.id LIKE 'esp-%' AND k.id NOT IN (${EXCL_SQL}) AND k.rarity = 'comun') AS "charsComun",
      (SELECT COUNT(*) FROM user_cards uc JOIN cards k ON k.id = uc.card_id WHERE uc.user_id = ?1 AND k.id LIKE 'esp-%' AND k.id NOT IN (${EXCL_SQL}) AND k.rarity = 'plata') AS "charsPlata",
      (SELECT COUNT(*) FROM user_cards uc JOIN cards k ON k.id = uc.card_id WHERE uc.user_id = ?1 AND k.id LIKE 'esp-%' AND k.id NOT IN (${EXCL_SQL}) AND k.rarity = 'oro') AS "charsOro",
      (SELECT COUNT(*) FROM vm_cities WHERE user_id = ?1) AS cities,
      (SELECT COUNT(*) FROM coin_ledger WHERE user_id = ?1 AND kind = 'mundo_tienda') AS "shopBuys",
      (SELECT COUNT(*) FROM vm_duos WHERE (a = ?1 OR b = ?1) AND status = 'activa') AS duo`,
      userId,
    ),
    streakOf(userId),
    db.prepare("SELECT DISTINCT country FROM vm_attacks WHERE user_id = ? AND status = 'terminado' AND kind <> 'guiado'").all(userId) as Promise<{ country: string }[]>,
    rankOf(userId),
    balanceOf(userId),
  ]);
  const num = (v: unknown) => Number(v ?? 0);
  const continents = new Set(places.map((p) => CONTINENT_OF.get(p.country)).filter(Boolean));
  return {
    lessons: num(c.lessons),
    lessonsToday: num(c.lessonsToday),
    maxLessonsDay: num(c.maxLessonsDay),
    courses: num(c.courses),
    cards: num(c.cards),
    posts: num(c.posts),
    comments: num(c.comments),
    likesReceived: num(c.likesReceived),
    likesGiven: num(c.likesGiven),
    maxLikesOne: num(c.maxLikesOne),
    streak: s.current,
    bestStreak: s.best,
    profileDone: !!c.profileDone,
    onMap: !!c.onMap,
    nightOwl: num(c.nightOwl) > 0,
    quizzesPassed: num(c.quizzesPassed),
    quizzesPerfect: num(c.quizzesPerfect),
    chests: num(c.chests),
    weeklyWins: num(c.weeklyWins),
    earlyBird: num(c.earlyBird) > 0,
    goldens: num(c.goldens),
    lucky: isLuckyDay(userId),
    daysMember: num(c.daysMember),
    daysActive: num(c.daysActive),
    sunday: num(c.sunday) > 0,
    christmas: num(c.christmas) > 0,
    newYear: num(c.newYear) > 0,
    cinderella: num(c.cinderella) > 0,
    games: num(g.games),
    wins: num(g.wins),
    losses: num(g.losses),
    retoWins: num(g.retoWins),
    perfects: num(g.perfects),
    flash: num(g.flash),
    zeros: num(g.zeros),
    maxGamesDay: num(g.maxGamesDay),
    insomnia: num(g.insomnia) > 0,
    conquests: num(g.conquests),
    steals: num(g.steals),
    defenses: num(g.defenses),
    clutch: num(g.clutch),
    tieDefenses: num(g.tieDefenses),
    countries: places.length,
    continents: continents.size,
    packsOpened: num(g.packsOpened),
    chars: num(g.chars),
    charsComun: num(g.charsComun),
    charsPlata: num(g.charsPlata),
    charsOro: num(g.charsOro),
    cities: num(g.cities),
    shopBuys: num(g.shopBuys),
    duo: num(g.duo) > 0,
    level: rank + 1,
    coinsNow,
  };
}

// ---------- Dar un logro (y su regalo) ----------

/** Lo que trae un logro además de monedas. Cada cosa con su referencia: aunque se llame dos veces, se da una sola. */
async function deliverGift(userId: string, a: Achievement) {
  const g = a.gift;
  if (!g) return;
  const pack = db.prepare("INSERT INTO vm_packs (id, user_id, source, ref) VALUES (?, ?, ?, ?) ON CONFLICT DO NOTHING");
  for (let i = 1; i <= (g.packs ?? 0); i++) await pack.run(randomUUID(), userId, "logro", `${a.code}:${i}`);
  for (let i = 1; i <= (g.gold ?? 0); i++) await pack.run(randomUUID(), userId, "oro", `logro:${a.code}:${i}`);
  if (g.protector) {
    // Caben 2: si ya los tiene (o aún no tiene equipo), se lleva lo que cuesta uno en la tienda
    const up = await db.prepare("UPDATE vm_members SET protectors = LEAST(2, protectors + ?) WHERE user_id = ? AND protectors < 2").run(g.protector, userId);
    if (!Number(up.changes))
      await db.prepare("INSERT INTO coin_ledger (user_id, amount, kind, ref, note) VALUES (?, ?, 'logro', ?, ?) ON CONFLICT DO NOTHING").run(userId, 50 * g.protector, a.code, `Logro ${a.name}: protector (ya tenías los que caben)`);
  }
  if (g.extra)
    await db
      .prepare("INSERT INTO vm_extra (user_id, day, won) VALUES (?, ?, ?) ON CONFLICT(user_id, day) DO UPDATE SET won = vm_extra.won + excluded.won")
      .run(userId, dayKey(), g.extra);
  // Lo de lucir: es tuyo para siempre y te lo pones al momento (la insignia, solo si no llevabas ninguna)
  if (g.badge) {
    await db.prepare("INSERT INTO user_items (user_id, item_id) VALUES (?, ?) ON CONFLICT DO NOTHING").run(userId, `badge:${g.badge}`);
    await db.prepare("UPDATE users SET badge = ? WHERE id = ? AND badge IS NULL").run(g.badge, userId);
  }
  if (g.frame) {
    await db.prepare("INSERT INTO user_items (user_id, item_id) VALUES (?, ?) ON CONFLICT DO NOTHING").run(userId, `frame:${g.frame}`);
    await db.prepare("UPDATE users SET frame = ? WHERE id = ?").run(g.frame, userId);
  }
}

/** Apunta un logro. Si es nuevo, entrega su regalo. Devuelve si era nuevo. */
export async function grantAchievement(userId: string, a: Achievement) {
  const r = await db.prepare("INSERT INTO user_achievements (user_id, code, xp) VALUES (?, ?, ?) ON CONFLICT DO NOTHING").run(userId, a.code, a.xp);
  if (!Number(r.changes)) return false;
  await deliverGift(userId, a);
  return true;
}

/** Guarda los logros recién conseguidos (con sus monedas y su regalo). Se llama en cada visita: es barato. */
export async function checkAchievements(userId: string) {
  // Lo que ya tiene y sus números, a la vez.
  const [rows, s] = await Promise.all([
    db.prepare("SELECT code FROM user_achievements WHERE user_id = ?").all(userId) as Promise<{ code: string }[]>,
    statsOf(userId),
  ]);
  const have = new Set(rows.map((r) => r.code));
  const fresh = ACHIEVEMENTS.filter((a) => {
    if (have.has(a.code) || a.egg) return false;
    const [cur, goal] = a.progress(s);
    return cur >= goal;
  });
  for (const a of fresh) await grantAchievement(userId, a);
}

export async function earnedAchievements(userId: string): Promise<{ code: string; earned_at: string }[]> {
  return await db.prepare("SELECT code, earned_at FROM user_achievements WHERE user_id = ? ORDER BY earned_at").all(userId) as {
    code: string;
    earned_at: string;
  }[];
}

export type Celebration =
  | { type: "achievement"; code: string; emoji: string; name: string; desc: string; xp: number; tier: Achievement["tier"]; secret: boolean; gift: string }
  | { type: "level"; level: number };

/** Logros sin ver y subidas de nivel pendientes de celebrar. */
export async function pendingCelebrations(userId: string, xp: number | Promise<number>): Promise<Celebration[]> {
  const out: Celebration[] = [];
  // Los logros sin ver, el último rango celebrado y la XP, todo a la vez.
  const [unseen, lastRow, points] = await Promise.all([
    db.prepare("SELECT code FROM user_achievements WHERE user_id = ? AND seen_at IS NULL ORDER BY earned_at").all(userId) as Promise<{ code: string }[]>,
    db.prepare("SELECT last_rank FROM users WHERE id = ?").get(userId) as Promise<{ last_rank: number }>,
    xp,
  ]);
  for (const r of unseen) {
    const a = ACHIEVEMENTS.find((x) => x.code === r.code);
    if (a) out.push({ type: "achievement", code: a.code, emoji: a.emoji, name: a.name, desc: a.desc, xp: a.xp, tier: a.tier, secret: !!a.secret, gift: giftText(a.gift) });
  }
  // last_rank 0 = aún sin apuntar (al pasar del nivel viejo al rango único): se apunta sin celebrar
  const last = lastRow.last_rank;
  const lvl = levelFor(points);
  if (last && lvl > last) out.push({ type: "level", level: lvl });
  else if (lvl !== last) await db.prepare("UPDATE users SET last_rank = ? WHERE id = ?").run(lvl, userId);
  return out;
}
