"use server";

import { randomUUID } from "node:crypto";
import { cookies, headers } from "next/headers";
import { clientIp } from "@/lib/auth/client-ip";
import { db, newId, tx } from "@/lib/core/db";
import { BIGS, canOpen, dayOf, GIFTS, giftToday, LATE_DAY, MIX, OPEN, type Group, type Opened } from "./prizes";
import { DEVICE_COOKIE, draw, nameTaken, newCode, prizesOf, spinsOf, startOf, story, type Spin } from "./spin";

/** Personas nuevas por conexión cada hora: las redes de los móviles juntan a mucha gente en una sola. Quien ya abrió otro día no cuenta. */
const PER_IP_HOUR = 600;
/** Llamadas y pases por conexión cada hora: que nadie se los lleve todos con emails inventados. A los demás les toca otro regalo. */
const BIG_PER_IP_HOUR = 1;
const UUID = /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/;

const SAME_NAME = "Ese nombre ya está cogido. Añade tu segundo apellido o tu ciudad. ¿Ya habías entrado? Usa el mismo email.";

/** key: el identificador que se inventa el navegador antes de abrir (browserKey, en Arbol.tsx). Si la respuesta se pierde por el camino, al repetir se sabe que es el mismo. */
export type OpenInput = { group: Group; gift: number; name: string; email: string; test: boolean; seen: number[]; key?: string };

/** Abre un regalo. Abierta a cualquiera (sin sesión): el premio lo decide siempre el servidor. */
export async function openGift(input: OpenInput): Promise<Opened | { error: string; name?: boolean; start?: number }> {
  const { group, gift, test } = input ?? {};
  if (typeof group !== "string" || !Object.hasOwn(MIX, group)) return { error: "Elige primero si estás en Skool." };
  if (!Number.isInteger(gift) || gift < 0 || gift >= GIFTS) return { error: "Elige uno de los regalos." };
  // Sin casilla trampa: Chrome la rellenaba solo y echaba a personas de verdad (24-12-2026). De los robots se ocupa el tope por conexión

  const ip = clientIp(await headers());
  const hits = async (key: string) => ((await db.prepare("SELECT COUNT(*) AS n FROM rate_hits WHERE key = ? AND at >= datetime('now', '-3600 seconds')").get(key)) as { n: number }).n;
  const hit = (key: string) => db.prepare("INSERT INTO rate_hits (key) VALUES (?)").run(key);
  const tooMany = async () => {
    await hit(`ruleta:${ip}`);
    return (await hits(`ruleta:${ip}`)) > PER_IP_HOUR ? { error: "Se han abierto muchos regalos seguidos desde aquí. Espera un rato y vuelve a probar." } : null;
  };

  if (test === true) {
    // De prueba: no se guarda nada; lo que ya ha salido lo cuenta la propia página
    const wait = await tooMany();
    if (wait) return wait;
    const nums = Array.isArray(input.seen) ? input.seen.filter((x) => typeof x === "number").slice(0, GIFTS) : [];
    const { story } = await draw(group, gift, { nums }, true);
    return { gift, story };
  }
  if (!OPEN) return { error: "Abre muy pronto." };

  // Cada regalo, en su día (hora de España); quien llega tarde, también los de antes (se mira abajo, al saber quién es). Quien se dejó la página abierta de ayer, que la recargue
  const today = giftToday();
  if (today >= GIFTS) return { error: "Los regalos se acabaron el 31 de diciembre." };
  const gone = `El regalo del ${dayOf(gift)} ya pasó. Recarga la página para abrir el de hoy.`;
  if (gift > today) return { error: `Ese regalo se abre el día ${dayOf(gift)}.` };
  if (!canOpen(gift, today, today)) return { error: gone };

  const jar = await cookies();
  const cookie = jar.get(DEVICE_COOKIE)?.value ?? "";
  const lucky = async () => (await hits(`ruleta-gordo:${ip}`)) < BIG_PER_IP_HOUR && !!(await hit(`ruleta-gordo:${ip}`));
  const device = [cookie, input.key].find((x) => typeof x === "string" && UUID.test(x)) ?? randomUUID();
  const known = (await db.prepare("SELECT name, email FROM ruleta_giros WHERE device = ? LIMIT 1").get(device)) as Pick<Spin, "name" | "email"> | undefined;
  if (!known) {
    const wait = await tooMany();
    if (wait) return wait;
  }
  // Quien ya ha abierto alguno en este navegador sigue siendo la misma persona, escriba lo que escriba
  const name = known?.name ?? (typeof input.name === "string" ? input.name : "").trim().replace(/\s+/g, " ").slice(0, 80);
  const email = known?.email ?? (typeof input.email === "string" ? input.email : "").replace(/\s+/g, "").toLowerCase();
  if (name.split(" ").length < 2) return { error: "Escribe tu nombre y apellido." };
  if (email.length > 200 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { error: "Revisa tu email: le falta algo (por ejemplo, la @ o el «.com»)." };

  const r = await tx(
    async (): Promise<Opened | { error: string; name?: boolean; start?: number }> => {
      // Lo que promete la página de privacidad: los datos se guardan como mucho un año
      await db.prepare("DELETE FROM ruleta_giros WHERE at < datetime('now', '-1 year')").run();
      const had = await spinsOf(device, email);
      if (!had.length && (await nameTaken(name, email))) return { error: SAME_NAME, name: true };
      // Solo se puede en un árbol: quien ya empezó en uno sigue en ese, aunque ahora diga lo contrario
      const mine = had[0]?.grupo ?? group;
      // Viene de otro navegador (Instagram y luego Safari, móvil y ordenador): se le enseñan también los que ya abrió
      const all = had.length && !known ? { all: await prizesOf(had, device) } : {};
      const start = had.length ? startOf(had) : today;
      // Ya lo había abierto (se cortó la conexión, dos toques, otro navegador): sale el mismo premio, nunca otro
      const again = had.find((g) => g.slot === gift);
      if (again) return { gift, story: await story(again.cuento, again.device === device, again.codigo), ...all, start };
      if (!canOpen(gift, today, start)) return { error: start < LATE_DAY ? "Tú ya habías empezado el árbol: solo puedes abrir el regalo de hoy." : gone, start };
      // Ha abierto todos los de antes, cada uno en su día
      const every = (n: number) => start < LATE_DAY && Array.from({ length: n }, (_, i) => i).every((i) => had.some((g) => g.slot === i));
      const won = await draw(mine, gift, { nums: had.flatMap((g) => (g.cuento === null ? [] : [g.cuento])), late: start >= LATE_DAY, daily: every(gift), loyal: every(LATE_DAY), name, email, lucky }, false);
      const code = won.num !== null && BIGS.includes(won.num) ? await newCode() : null;
      await db.prepare("INSERT INTO ruleta_giros (id, grupo, name, email, device, slot, cuento, codigo) VALUES (?, ?, ?, ?, ?, ?, ?, ?)").run(newId(), mine, name, email, device, gift, won.num, code);
      return { gift, story: won.story && code ? { ...won.story, code } : won.story, ...all, start };
    },
    `u:ruleta:${email}`,
    `u:ruleta-nav:${device}`,
  );
  if (cookie !== device && !("error" in r)) jar.set(DEVICE_COOKIE, device, { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 365 * 86400 });
  return r;
}

/** Al rellenar el formulario: avisa si el nombre ya lo tiene otra persona, antes de llegar al árbol. No guarda nada; openGift lo vuelve a mirar. */
export async function checkName(input: { name: string; email: string }): Promise<string> {
  if (typeof input?.name !== "string" || typeof input.email !== "string" || input.name.length > 80 || input.email.length > 200) return "";
  const key = `ruleta-nombre:${clientIp(await headers())}`;
  await db.prepare("INSERT INTO rate_hits (key) VALUES (?)").run(key);
  const { n } = (await db.prepare("SELECT COUNT(*) AS n FROM rate_hits WHERE key = ? AND at >= datetime('now', '-3600 seconds')").get(key)) as { n: number };
  if (n > PER_IP_HOUR) return "";
  return (await nameTaken(input.name, input.email.replace(/\s+/g, "").toLowerCase())) ? SAME_NAME : "";
}
