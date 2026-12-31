import { schoolDay } from "@/lib/core/today";

/**
 * arboldenavidad.paumartifelip.com (Pau, 25-12-2026): un árbol de Navidad con siete regalos debajo, uno para cada día del 25 al 31 (antes era una ruleta; la dirección
 * y las tablas conservan el nombre). Cada regalo lleva un cuento de Colorín Colorado o un vídeo o una guía de Pau, y a algunos un premio gordo (BIGS).
 * Los textos de los cuentos están en la base de datos (tabla ruleta_cuentos, scripts/ruleta-cuentos.mjs), nunca aquí:
 * el repositorio es público.
 */
export type Group = "skool" | "nuevo";

/** false = «Abre muy pronto»: no se piden datos ni se abre nada (salvo en ?prueba=1, que no guarda nada). */
export const OPEN = true;

/**
 * Un regalo por día, del 25 al 31 de diciembre (Pau, 25-12-2026: «así logramos que la gente entre una vez cada día»).
 * Cada uno se abre solo en su día, en hora de España; el que no se abre, se pierde (salvo quien llega tarde: LATE_DAY). La prueba hace lo mismo, con un botón para pasar de día.
 */
const FIRST_DAY = "2026-12-25";
export const GIFTS = 7;
/** Qué regalo toca hoy: 0 es el del 25, 6 el del 31. Menos de 0, aún no ha empezado; GIFTS o más, ya se acabó. */
export const giftToday = () => Math.round((Date.parse(schoolDay()) - Date.parse(FIRST_DAY)) / 864e5);
/** Qué regalo tocaba en ese momento (fecha de la base de datos, en UTC). */
export const giftOn = (at: string) => Math.round((Date.parse(schoolDay(Date.parse(at.replace(" ", "T") + "Z"))) - Date.parse(FIRST_DAY)) / 864e5);
/**
 * Quien llega tarde (Pau, 30-12-2026): el que abre su primer regalo el 30 o el 31 puede abrir también los de antes de llegar. Quien ya había empezado y se
 * saltó un día, no. start: el regalo que tocaba el día que empezó esa persona.
 */
export const LATE_DAY = 5;
export const canOpen = (gift: number, today: number, start: number) => gift === today || (gift < today && gift < start && start >= LATE_DAY);
/** El número del día de cada regalo: 25, 26… */
export const dayOf = (gift: number) => Number(FIRST_DAY.slice(8)) + gift;

/** Un cuento, un vídeo de Pau si lleva «video» (su código de YouTube), un premio gordo (BIGS) si lleva «pass» (la dirección para usarlo; vacía en la prueba, en la llamada y en la de beta tester; en el descuento, el código, y en «until» hasta cuándo vale), una guía si lleva «guide» (el enlace al PDF), o los juegos si lleva «game» (la dirección de la web). «skill»: el texto de la habilidad (SKILL); vacío en la prueba. «code»: el número del premio gordo, para que Pau lo valide; solo donde se abrió. */
export type Story = { num: number; title: string; ref: string; body: string; video?: string; pass?: string; until?: string; guide?: string; game?: string; skill?: string; code?: string };
/**
 * De los siete regalos, cuántos son guías y cuántos vídeos; el resto, cuentos. Las guías, sobre todo
 * para los de Skool (Pau, 25-12-2026). El primero que abre cada persona va aparte: FIRST.
 */
export const MIX: Record<Group, { guides: number; videos: number }> = { skool: { guides: 5, videos: 1 }, nuevo: { guides: 3, videos: 2 } };
/** Las guías están en la base de datos desde este número (scripts/ruleta-guias.mjs): sus enlaces no van aquí, el repositorio es público. */
export const GUIDE = 3001;
/**
 * Las dos guías estrella: crecer en YouTube y crecer en Instagram. Las dos salen mucho en el primer regalo (FIRST). Después, a la gente nueva, casi nunca: una de cada STAR_ONE_IN guías.
 */
export const STARS = [3013, 3014];
export const STAR_ONE_IN = 15;
/** El glosario de bolsillo de YouTube: a los de Skool, casi siempre; a la gente nueva, tan poco como las estrella. */
export const GLOSSARY = 3016;
/** Instalar la extensión de Claude. */
const CLAUDE_GUIDE = 3015;
/**
 * La habilidad de edición de vídeos de Pau (29-12-2026), para que cada uno la ponga en su Claude, Gemini o ChatGPT: solo para los de Skool. A todos los que abran el 29
 * (SKILL_DAY) y no ganen la semana de Claude Pro; a los demás, el 30 o el 31 (SURE). Su texto está en la base de datos (scripts/ruleta-skill.mjs), nunca aquí: el repositorio es público.
 */
export const SKILL = 1902;
export const SKILL_DAY = 4;
/**
 * Lo que le toca seguro a cada persona, justo después del primer regalo: así lo tiene aunque solo venga tres o cuatro días (Pau, 25-12-2026).
 * Una fila por turno; dentro de la fila, al azar.
 */
export const SURE: Record<Group, number[][]> = { skool: [[SKILL], STARS, [CLAUDE_GUIDE]], nuevo: [[CLAUDE_GUIDE]] };
/** El primer regalo que abre cada persona, de cada 100 (Pau, 25-12-2026: que el primer día dé ganas de seguir). «guide»: una de las guías normales. A los de Skool, casi todo guías. */
export const FIRST = {
  skool: { youtube: 35, instagram: 35, guide: 25, video: 3, tale: 2 },
  nuevo: { youtube: 30, instagram: 30, guide: 15, video: 15, tale: 10 },
};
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
 * El pase dorado: 7 días gratis en la escuela. Les toca seguro a todos los que han abierto su regalo cada día, desde el del 25, no son de Skool y no tienen ya otro premio gordo: el 30, o el 31
 * si el 30 no les salió (Pau, 30-12-2026: «a las personas que han abierto un regalo cada día sí les debe tocar, o los 7 días o la escuela por 24 €»). A nadie
 * más, y uno por persona. La dirección lleva un código: se lee de la base de datos y solo se manda a quien le toca.
 */
export const PASS = 2001;
export const PASS_DAY = 5;
/** Pases en total (Pau, 31-12-2026: «que lleguen a 15»). El 31 (LOYAL_DAY) les salen a los primeros que abran, hayan venido o no cada día, hasta que se acaban. */
export const PASSES = 15;

/**
 * El descuento (Pau, 25-12-2026): la escuela por DEAL_TO al mes en vez de DEAL_FROM, para siempre. Solo gente nueva, nunca
 * a quien ya está en la escuela, y solo el 30 o el 31 (desde DEAL_DAY), a quien ha ido abriendo: con DEAL_MIN regalos abiertos o más antes de ese (Pau: «si abres todos
 * los días y casi no te toca nada, y un día te toca, es wow»). Para DEALS personas en total (Pau, 30-12-2026: «que le toquen a 10 personas»): les sale seguro, por orden
 * de llegada, hasta que se acaban. Quien llega tarde (LATE_DAY) no entra: es el premio de quien ha venido varios días. Para todos vale hasta el 5 de enero, como regalo de Reyes. El código está en la base de datos (app_meta,
 * «regalo_descuento»), nunca aquí: mientras no esté, no sale.
 */
export const DEAL = 2002;
export const DEALS = 10;
/**
 * Y aparte de esos, el 31 les sale seguro a los que abrieron todos los días del 25 al 29 y no son de Skool, aunque ya tengan otro premio gordo (Pau, 30-12-2026:
 * «dales también los $24,99 a esas 5 personas, pero mañana»).
 */
export const LOYAL_DAY = 6;
/** Descuentos en total, contando los de LOYAL_DAY (Pau, 31-12-2026: «ya hay 14, regala una más solo»). El último se guarda para quien abrió todos los días; si a esta hora no ha venido, para el siguiente que haya ido abriendo. */
export const DEALS_ALL = 15;
export const DEAL_FREE = "2026-12-31T21:00:00+01:00";
export const DEAL_MIN = 3;
export const DEAL_DAY = 5;
export const DEAL_FROM = 59;
export const DEAL_TO = 24.99;
/** Los precios por los que va bajando la animación del Gordo, con una parada en cada uno. */
export const PRICES = [DEAL_FROM, 50, 40, 30, DEAL_TO];
/** Las 9:00 del 6 en España: así el 5 se acaba también en toda América. El código tiene que durar en Stripe, como poco, hasta esta hora. */
export const DEAL_UNTIL = "2027-01-06T09:00:00+01:00";
export const DEAL_LAST = "5 de enero";
/**
 * El Gordo de una sola persona (Pau, 30-12-2026): el 31 le toca seguro la escuela por OWN_TO al mes a quien diga la base de datos (app_meta, «regalo_oferta»: su email, nunca aquí).
 * Es alguien que ya está dentro: no lleva código, porque con él se apuntaría dos veces. Lo canjea con Pau por WhatsApp, y Pau le cambia el precio.
 */
export const OWN = 2006;
export const OWN_TO = 39;
export const isDeal = (num?: number) => num === DEAL || num === OWN;
export const dealTo = (num: number) => (num === OWN ? OWN_TO : DEAL_TO);
const OWN_PRICES = [DEAL_FROM, 55, 50, 45, OWN_TO];
export const pricesOf = (num: number) => (num === OWN ? OWN_PRICES : PRICES);
/** En dólares, igual que en /apuntate y en lo que se cobra (Pau, 30-12-2026): «$24,99». */
export const usd = (n: number) => `$${String(n).replace(".", ",")}`;

/** Una llamada de 10 minutos con Pau (25-12-2026). Cuántas hay para cada grupo. Sin enlace: Pau escribe al email de quien la gana (/members/regalos). */
export const CALL = 2003;
/** false = ya no le toca a nadie más (Pau, 30-12-2026, con 5 ya repartidas). Quien ya la tiene, la conserva. */
export const CALL_ON: boolean = false;
export const CALLS: Record<Group, number> = { skool: 3, nuevo: 10 };
export const CALL_ONE_IN: Record<Group, number> = { skool: 4, nuevo: 12 };
/**
 * Beta tester de la nueva escuela (Pau, 25-12-2026): a TODOS los de Skool que abran 4 días o más, el 30 (o el 31, si el 30 no llegaban). BETA_MIN: los que
 * ya han abierto antes de ese. Sin enlace a propósito: el de entrar gratis es para siempre y aquí cualquiera puede decir que es de Skool; Pau mira su
 * email en /members/regalos y le manda la entrada.
 */
export const BETA = 2004;
/** false = de momento no le toca a nadie más (Pau, 30-12-2026, con 4 ya repartidas). Quien ya la tiene, la conserva. */
export const BETA_ON: boolean = false;
export const BETA_MIN = 3;
export const BETA_DAY = 5;
/**
 * Una semana gratis de Claude Pro (Pau, 29-12-2026): PROS personas en total, solo de Skool, desde el 29 (y el 30 y el 31, si queda alguna). Son sus pases de invitado de Claude:
 * tiene tres, son para gente que conoce y no se pueden repartir de forma automática (anthropic.com/legal/guest-pass-terms). Por eso aquí no hay enlace:
 * Pau comprueba en Skool quién es y se lo manda él.
 */
export const PRO = 2005;
export const PROS = 3;
export const PRO_DAY = 4;
/** De cada cuántos regalos de Skool sale una, mientras queden. */
export const PRO_ONE_IN = 3;
/** Los premios gordos, con su gala de medio minuto. Uno como mucho por persona, sea cual sea (salvo LOYAL_DAY), y ninguno a quien llega tarde (LATE_DAY) (Pau, 30-12-2026). */
export const BIGS = [PASS, DEAL, CALL, BETA, PRO, OWN];

/**
 * Los juegos (Pau, 26-12-2026): la web que ha creado él, juegacontupareja.com. Es gratis para cualquiera, así que es un regalo normal, sin gala.
 * Solo en el regalo del 26 (GAMES_DAY) y a quien ya abrió el del 25: a GAMES_CHANCE de cada 100. Lo que le tocaba ese día le sale al siguiente.
 */
export const GAMES = 1901;
export const GAMES_DAY = 1;
export const GAMES_CHANCE = 35;
export const GAMES_GIFT: Story = { num: GAMES, title: "Juega con tu pareja", ref: "", body: "", game: "https://www.juegacontupareja.com/" };

/** El 28 y el 29, regalos flojos para todos (Pau, 27-12-2026): solo cuentos y vídeos, ni guías ni premios gordos (menos la semana de Claude Pro y la habilidad de edición, que pidió para el 29 a los de Skool). Así el 30 y el 31 ilusionan más. Lo que faltaba por tocar sale después. */
export const WEAK_DAYS = [3, 4];

/** gift: qué regalo es (0, el del 25; 6, el del 31). */
export type Prize = { gift: number; story: Story | null };
export type Past = { group: Group; first: string; email: string; prizes: Prize[]; start: number };
/** Lo que devuelve abrir uno. all: si esa persona ya había abierto otros en otro navegador, todos, para que no le salgan como perdidos. */
export type Opened = Prize & { all?: Prize[]; start?: number };
