import "server-only";
import { randomInt } from "node:crypto";
import { inviteCode } from "@/lib/auth/invite";
import { db, tx } from "@/lib/core/db";
import { OFFICIAL_URL } from "@/lib/core/site-url";
import { sameName } from "./names";
import { BETA, BETA_DAY, BETA_MIN, BETA_ON, BIGS, CALL, CALL_ON, CALL_ONE_IN, CALLS, DEAL, DEAL_DAY, DEAL_FREE, DEAL_MIN, dealTo, DEAL_UNTIL, DEALS, DEALS_ALL, FIRST, GAMES, GAMES_CHANCE, GAMES_DAY, GAMES_GIFT, giftOn, GIFTS, GLOSSARY, GUIDE, isDeal, LOYAL_DAY, MIX, OWN, PASS, PASS_DAY, PASSES, PRO, PRO_DAY, PRO_ONE_IN, PROS, SKILL, SKILL_DAY, STAR_ONE_IN, STARS, SURE, usd, VIDEOS, WEAK_DAYS, type Group, type Past, type Prize, type Story } from "./prizes";

export const DEVICE_COOKIE = "ruleta";
/** Mientras está cerrado: quien entró una vez con «?prueba=1» (Pau) sigue en modo prueba aunque abra la dirección normal. «?prueba=0» lo quita. */
export const TEST_COOKIE = "arbol-prueba";
export type Spin = { grupo: Group; name: string; email: string; device: string; slot: number; cuento: number | null; at: string; codigo: string | null };

/** Todo lo que ha abierto una persona: mismo navegador o mismo email. */
export async function spinsOf(device: string, email: string) {
  return (await db.prepare("SELECT grupo, name, email, device, slot, cuento, at, codigo FROM ruleta_giros WHERE device = ? OR email = ? ORDER BY at, id").all(device, email)) as Spin[];
}

/**
 * Sortea lo que lleva un regalo: un premio gordo, una guía, un vídeo o un cuento que la persona aún no tenga (reparto en MIX).
 * late: ha llegado tarde, sin premios gordos. daily: ha abierto todos los días hasta hoy. loyal: abrió todos los días del 25 al 29 (LOYAL_DAY).
 * En la prueba solo salen los 5 primeros cuentos y las 3 primeras guías, para no regalar la colección entera.
 */
export async function draw(group: Group, gift: number, had: { nums: number[]; late?: boolean; daily?: boolean; loyal?: boolean; name?: string; email?: string; lucky?: () => Promise<boolean> }, test: boolean): Promise<{ num: number | null; story: Story | null }> {
  const count = had.nums.length;
  // Cuántos le quedan contando este: los días hasta el 31 (en la prueba y quien llega tarde los pueden abrir todos)
  const left = Math.max(1, GIFTS - (test || had.late ? count : gift));
  const guides = MIX[group].guides - had.nums.filter((n) => n >= GUIDE).length;
  const videos = MIX[group].videos - had.nums.filter((n) => n > 1000 && n < GAMES).length;
  // En la prueba los premios gordos salen siempre (el pase el 27, el descuento el 30 y la llamada el 31; en Skool, la llamada el 27, la de beta tester el 30 y la semana de Claude Pro el 31), pero sin su enlace ni su código: a esa página entra cualquiera
  if (test) {
    // El 26, los juegos
    if (gift === GAMES_DAY && !had.nums.includes(GAMES)) return { num: GAMES, story: GAMES_GIFT };
    const num = (group === "nuevo" ? [0, 0, PASS, 0, 0, DEAL, CALL_ON ? CALL : 0] : [0, 0, CALL_ON ? CALL : 0, 0, 0, BETA_ON ? BETA : 0, PRO])[gift];
    if (num && !had.nums.includes(num)) return { num, story: big(num, "") };
  }
  // El Gordo que Pau ha reservado para una persona en concreto
  if (!test && gift === LOYAL_DAY && !had.nums.includes(OWN) && (await reserved(had.email ?? ""))) return { num: OWN, story: await story(OWN) };
  // Un solo premio gordo por persona, sea cual sea, y ninguno a quien llega tarde (Pau, 30-12-2026)
  const bigOk = !test && !had.late && !had.nums.some((n) => BIGS.includes(n));
  const beta = BETA_ON && bigOk && group === "skool" && gift >= BETA_DAY && count >= BETA_MIN;
  // La semana de Claude Pro va antes que la de beta tester el 30 (esa le sale el 31); el 31, solo a quien no le falte la de beta tester
  if (group === "skool" && bigOk && gift >= PRO_DAY && !(beta && gift > BETA_DAY) && randomInt(PRO_ONE_IN) === 0 && (await anyLeft(PRO, PROS, group)) && (!had.lucky || (await had.lucky()))) return { num: PRO, story: await story(PRO) };
  if (beta) return { num: BETA, story: await story(BETA) };
  // La habilidad de edición de vídeos, a todos los de Skool que abran el 29
  if (group === "skool" && gift === SKILL_DAY && !had.nums.includes(SKILL)) {
    const s = await story(SKILL);
    if (s) return { num: SKILL, story: test ? { ...s, skill: "" } : s };
  }
  const weak = WEAK_DAYS.includes(gift);
  // El primer regalo, con su propio reparto
  let first: keyof (typeof FIRST)[Group] | null = null;
  if (!count && !weak) {
    let n = randomInt(100);
    first = (Object.keys(FIRST[group]) as (keyof (typeof FIRST)[Group])[]).find((k) => (n -= FIRST[group][k]) < 0) ?? "guide";
    const star = first === "youtube" ? await story(STARS[0]) : first === "instagram" ? await story(STARS[1]) : null;
    if (star) return { num: star.num, story: star };
  }
  if (group === "nuevo") {
    // El 31, el descuento a los que abrieron todos los días: aparte de los DEALS y aunque ya tengan otro premio gordo
    if (!test && had.loyal && gift === LOYAL_DAY && !had.nums.includes(DEAL) && !(await inSchool(had.email ?? "", had.name ?? "")) && (await anyLeft(DEAL, DEALS_ALL, group))) return { num: DEAL, story: await story(DEAL) };
    // Ni el pase ni el descuento le salen a quien ya es de la escuela, aunque diga que es nuevo
    const outside = bigOk && gift >= Math.min(PASS_DAY, DEAL_DAY) && !(await inSchool(had.email ?? "", had.name ?? ""));
    // El pase: el 30, a quien ha abierto cada día; el 31, a los primeros que vengan
    if (outside && (had.daily || gift === LOYAL_DAY) && gift >= PASS_DAY && !(await hasAccount(had.email ?? "")) && (await anyLeft(PASS, PASSES, group))) return { num: PASS, story: await story(PASS) };
    // El descuento, solo al final y a quien ha ido abriendo, hasta que se acaban
    if (outside && count >= DEAL_MIN && gift >= DEAL_DAY && (await anyLeft(DEAL, Date.now() > Date.parse(DEAL_FREE) ? DEALS_ALL : DEALS, group))) return { num: DEAL, story: await story(DEAL) };
  }
  if (!test && count && gift === GAMES_DAY && !had.nums.includes(GAMES) && randomInt(100) < GAMES_CHANCE) return { num: GAMES, story: GAMES_GIFT };
  // Después del primero, antes que nada, las guías que le tocan seguro
  for (const row of count && !weak ? SURE[group] : []) {
    const mine = row.filter((n) => !had.nums.includes(n) && !(n === SKILL && gift < SKILL_DAY));
    const num = mine.length ? mine[randomInt(mine.length)] : 0;
    const sure = num ? await story(num) : null;
    if (sure) return { num, story: sure };
  }
  // La llamada, solo si después aún queda sitio para las que le faltan
  if (count && !weak && left > guides) {
    if (CALL_ON && bigOk) {
      if (randomInt(CALL_ONE_IN[group]) === 0 && (await anyLeft(CALL, CALLS[group], group)) && (!had.lucky || (await had.lucky()))) return { num: CALL, story: await story(CALL) };
    }
  }
  const at = randomInt(left);
  const kind = weak ? (randomInt(2) ? "tale" : "video") : first ?? (at < guides ? "guide" : at < guides + videos ? "video" : "tale");
  if (kind === "video") {
    const fresh = VIDEOS.filter((v) => !had.nums.includes(v.num));
    const v = fresh[randomInt(fresh.length)];
    return { num: v.num, story: v };
  }
  const [min, max] = kind !== "tale" ? [GUIDE, test ? GUIDE + 2 : 9999] : [1, test ? 5 : 999];
  const all = ((await db.prepare("SELECT num FROM ruleta_cuentos WHERE num BETWEEN ? AND ? ORDER BY num").all(min, max)) as { num: number }[]).map((r) => r.num);
  // Las estrella y el glosario, a la gente nueva solo muy de vez en cuando. A los de Skool (ya tienen las estrella), el glosario la mitad de las veces
  const picked = [...STARS, GLOSSARY];
  const rare = kind === "guide" && !first && !test && randomInt(group === "nuevo" ? STAR_ONE_IN : 2) === 0;
  const fresh = all.filter((n) => !had.nums.includes(n));
  const wanted = fresh.filter((n) => picked.includes(n) === rare);
  const from = wanted.length ? wanted : fresh.filter((n) => !picked.includes(n));
  if (!from.length) throw new Error("No hay cuentos o guías cargados (scripts/ruleta-cuentos.mjs y ruleta-guias.mjs)");
  const num = from[randomInt(from.length)];
  return { num, story: await story(num) };
}

/**
 * ¿Ya es de la escuela? Los de Skool (acceso libre) y quien paga, por su email o por su nombre y apellido (por si pone otro email). Quien solo la está probando, no:
 * a ese sí le sirve el descuento.
 */
async function inSchool(email: string, name: string) {
  const all = (await db.prepare("SELECT name, email FROM users WHERE access <> 'pago' OR sub_status IN ('active', 'trialing', 'past_due')").all()) as Pick<Spin, "name" | "email">[];
  const same = (u: { name?: string | null; email?: string | null }) => u.email?.toLowerCase() === email.toLowerCase() || (!!name && !!u.name && sameName(u.name, name));
  if (all.some(same)) return true;
  // Y los que siguen en el grupo de Skool, que aún no tienen cuenta aquí (la lista de alumnos.paumartifelip.com)
  const row = (await db.prepare("SELECT value FROM app_meta WHERE key = 'alumnos_skool'").get()) as { value: string } | undefined;
  const list = row ? (JSON.parse(row.value) as { filas?: { nombre?: string; email?: string; dentro?: boolean }[] }).filas ?? [] : [];
  return list.some((f) => f.dentro && same({ name: f.nombre, email: f.email }));
}

/** ¿Es la persona del Gordo reservado (OWN)? */
async function reserved(email: string) {
  const row = (await db.prepare("SELECT value FROM app_meta WHERE key = 'regalo_oferta'").get()) as { value: string } | undefined;
  return !!row?.value && row.value.toLowerCase() === email.toLowerCase();
}

/** ¿Hay otra persona (otro email) con un nombre igual o casi? Quien ya abrió con este email sigue siendo quien es. */
export async function nameTaken(name: string, email: string) {
  const all = (await db.prepare("SELECT DISTINCT name, email FROM ruleta_giros").all()) as Pick<Spin, "name" | "email">[];
  return !all.some((g) => g.email === email) && all.some((g) => sameName(g.name, name));
}

/** ¿Tiene ya cuenta, del tipo que sea? Con ella la invitación de 7 días no le dejaría entrar. */
const hasAccount = async (email: string) => !!(await db.prepare("SELECT 1 AS si FROM users WHERE LOWER(email) = ?").get(email.toLowerCase()));

const big = (num: number, url: string): Story => ({ num, title: num === PASS ? "7 días gratis en la escuela" : num === CALL ? "Una llamada de 10 minutos con Pau" : num === BETA ? "Beta tester de la nueva escuela" : num === PRO ? "Una semana gratis de Claude Pro" : `La escuela por ${usd(dealTo(num))} al mes`, ref: "", body: "", pass: url, ...(isDeal(num) ? { until: DEAL_UNTIL } : {}) });

/** La dirección para usar un premio gordo, o el código del descuento; vacía si aún no está puesta. */
async function bigLink(num: number) {
  if (num === CALL || num === BETA || num === PRO || num === OWN) return "";
  if (num === PASS) {
    const code = await inviteCode(false, "7");
    return code ? `${OFFICIAL_URL}/invitacion/${code}` : "";
  }
  const row = (await db.prepare("SELECT value FROM app_meta WHERE key = 'regalo_descuento'").get()) as { value: string } | undefined;
  return /^[A-Z0-9]{6,40}$/.test(row?.value ?? "") ? row!.value : "";
}

/** ¿Queda alguno? Las llamadas se cuentan por grupo. Dentro de la misma transacción que lo apunta y de uno en uno: nunca salen más de «max». */
const anyLeft = (num: number, max: number, group: Group) =>
  tx(async () => {
    const { n } = (await db.prepare(`SELECT COUNT(*) AS n FROM ruleta_giros WHERE cuento = ?${num === CALL ? " AND grupo = ?" : ""}`).get(...(num === CALL ? [num, group] : [num]))) as { n: number };
    return n < max && (num === CALL || num === PRO || !!(await bigLink(num)));
  }, "u:ruleta-pases");

/** El número de un premio gordo: seis cifras al azar que no tenga nadie más. */
export async function newCode() {
  for (;;) {
    const code = String(randomInt(100000, 1000000));
    if (!(await db.prepare("SELECT 1 AS si FROM ruleta_giros WHERE codigo = ?").get(code))) return code;
  }
}

/** mine: en el navegador donde le tocó. En otro, un premio gordo sale sin su enlace: con saber el email de alguien no basta para usarlo. */
export async function story(num: number | null, mine = true, code: string | null = null): Promise<Story | null> {
  if (num === null) return null;
  if (BIGS.includes(num)) {
    // Pasada la fecha del descuento, el código ya no se manda
    const late = isDeal(num) && Date.now() > Date.parse(DEAL_UNTIL);
    return { ...big(num, mine && !late ? await bigLink(num) : ""), ...(late ? { until: "" } : {}), ...(mine && code ? { code } : {}) };
  }
  if (num === GAMES) return GAMES_GIFT;
  const video = VIDEOS.find((v) => v.num === num);
  if (video) return video;
  const s = ((await db.prepare("SELECT num, title, ref, body FROM ruleta_cuentos WHERE num = ?").get(num)) as Story | undefined) ?? null;
  if (s?.num === SKILL) return { ...s, body: "", skill: s.body };
  // De una guía, lo guardado es su enlace
  return s && s.num >= GUIDE ? { ...s, body: "", guide: s.body } : s;
}

/** Para la página de prueba (?animaciones=1): el primer cuento y la primera guía, los mismos que ya salen en «?prueba=1». */
export const samples = () => Promise.all([story(1), story(GUIDE)]);

export const prizesOf = (all: Spin[], device: string) => Promise.all(all.map(async (g): Promise<Prize> => ({ gift: g.slot, story: await story(g.cuento, g.device === device, g.codigo) })));

/** El regalo que tocaba el día que abrió el primero (canOpen, en prizes.ts). Vienen por orden de fecha. */
export const startOf = (all: Spin[]) => giftOn(all[0].at);

/** Quien vuelve con el mismo navegador sigue donde estaba: sus regalos abiertos. */
export async function pastOf(device: string | undefined): Promise<Past | null> {
  if (!device || device.length > 64) return null;
  const own = (await db.prepare("SELECT name, email FROM ruleta_giros WHERE device = ? LIMIT 1").get(device)) as { name: string; email: string } | undefined;
  if (!own) return null;
  const all = await spinsOf(device, own.email);
  return { group: all[0].grupo, first: own.name.split(" ")[0], email: own.email, prizes: await prizesOf(all, device), start: startOf(all) };
}
