"use server";

import { randomUUID } from "node:crypto";
import { cookies, headers } from "next/headers";
import { clientIp } from "@/lib/auth/client-ip";
import { db, newId, tx } from "@/lib/core/db";
import { BONUS_ONE_IN, dayOf, GIFTS, giftToday, OPEN, type Group, type Prize } from "./prizes";
import { DEVICE_COOKIE, draw, spinsOf, type Spin } from "./spin";

/** Regalos por conexión cada hora: caben muchas personas en el mismo wifi, pero no un robot. */
const PER_IP_HOUR = 200;

export type OpenInput = { group: Group; gift: number; name: string; email: string; test: boolean; seen: number[]; bonus: boolean };

/** Abre un regalo. Abierta a cualquiera (sin sesión): el premio lo decide siempre el servidor. */
export async function openGift(input: OpenInput): Promise<Prize | { error: string }> {
  const { group, gift, test } = input ?? {};
  if (typeof group !== "string" || !Object.hasOwn(BONUS_ONE_IN, group)) return { error: "Elige primero si estás en Skool." };
  if (!Number.isInteger(gift) || gift < 0 || gift >= GIFTS) return { error: "Elige uno de los regalos." };
  // Sin casilla trampa: Chrome la rellenaba solo y echaba a personas de verdad (24-12-2026). De los robots se ocupa el tope por conexión

  const key = `ruleta:${clientIp(await headers())}`;
  await db.prepare("INSERT INTO rate_hits (key) VALUES (?)").run(key);
  const { n } = (await db.prepare("SELECT COUNT(*) AS n FROM rate_hits WHERE key = ? AND at >= datetime('now', '-3600 seconds')").get(key)) as { n: number };
  if (n > PER_IP_HOUR) return { error: "Se han abierto muchos regalos seguidos desde aquí. Espera un rato y vuelve a probar." };

  if (test === true) {
    // De prueba: no se guarda nada; lo que ya ha salido lo cuenta la propia página
    const nums = Array.isArray(input.seen) ? input.seen.filter((x) => typeof x === "number").slice(0, GIFTS) : [];
    const { bonus, story } = await draw(group, gift, { bonus: input.bonus === true, nums }, true);
    return { gift, bonus, story };
  }
  if (!OPEN) return { error: "Abre muy pronto." };

  // Cada regalo, en su día (hora de España). Quien se dejó la página abierta de ayer, que la recargue
  const today = giftToday();
  if (today >= GIFTS) return { error: "Los regalos se acabaron el 31 de diciembre." };
  if (gift !== today) return { error: gift < today ? `El regalo del ${dayOf(gift)} ya pasó. Recarga la página para abrir el de hoy.` : `Ese regalo se abre el día ${dayOf(gift)}.` };

  const jar = await cookies();
  const cookie = jar.get(DEVICE_COOKIE)?.value ?? "";
  const known = cookie && cookie.length <= 64 ? ((await db.prepare("SELECT name, email FROM ruleta_giros WHERE device = ? LIMIT 1").get(cookie)) as Pick<Spin, "name" | "email"> | undefined) : undefined;
  // Quien ya ha abierto alguno en este navegador sigue siendo la misma persona, escriba lo que escriba
  const name = known?.name ?? String(input.name ?? "").trim().replace(/\s+/g, " ").slice(0, 80);
  const email = known?.email ?? String(input.email ?? "").replace(/\s+/g, "").toLowerCase();
  if (name.split(" ").length < 2) return { error: "Escribe tu nombre y apellido." };
  if (email.length > 200 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { error: "Revisa tu email: le falta algo (por ejemplo, la @ o el «.com»)." };
  const device = known ? cookie : randomUUID();

  const r = await tx(
    async (): Promise<Prize | { error: string }> => {
      // Lo que promete la página de privacidad: los datos se guardan como mucho un año
      await db.prepare("DELETE FROM ruleta_giros WHERE at < datetime('now', '-1 year')").run();
      const had = await spinsOf(device, email);
      if (had.length && had[0].grupo !== group) return { error: "Ya abriste tus regalos en el otro árbol. Solo se puede en uno." };
      if (had.some((g) => g.slot === gift)) return { error: gift === GIFTS - 1 ? "Ya has abierto el último regalo." : "Ya has abierto el regalo de hoy. Mañana tienes otro." };
      const { num, bonus, story } = await draw(group, gift, { bonus: had.some((g) => g.bono), nums: had.flatMap((g) => (g.cuento === null ? [] : [g.cuento])), email }, false);
      await db.prepare("INSERT INTO ruleta_giros (id, grupo, name, email, device, slot, bono, cuento) VALUES (?, ?, ?, ?, ?, ?, ?, ?)").run(newId(), group, name, email, device, gift, bonus ? 1 : 0, num);
      return { gift, bonus, story };
    },
    `u:ruleta:${email}`,
  );
  if (!known && !("error" in r)) jar.set(DEVICE_COOKIE, device, { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 365 * 86400 });
  return r;
}
