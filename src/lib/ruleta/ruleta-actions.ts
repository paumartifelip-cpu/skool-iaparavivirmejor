"use server";

import { randomUUID } from "node:crypto";
import { cookies, headers } from "next/headers";
import { clientIp } from "@/lib/auth/client-ip";
import { db, newId, tx } from "@/lib/core/db";
import { OPEN, SLICES, SPINS, type Group, type SpinResult } from "./prizes";
import { DEVICE_COOKIE, draw, spinsOf, type Spin } from "./spin";

/** Giros por conexión cada hora: caben muchas personas en el mismo wifi, pero no un robot. */
const PER_IP_HOUR = 200;

export type SpinInput = { group: Group; name: string; email: string; web: string; test: boolean; seen: number[]; bonus: boolean };

/** Una tirada. Abierta a cualquiera (sin sesión): el premio lo decide siempre el servidor. */
export async function spinWheel(input: SpinInput): Promise<SpinResult | { error: string }> {
  const { group, web, test } = input ?? {};
  if (typeof group !== "string" || !Object.hasOwn(SLICES, group)) return { error: "Elige primero si estás en Skool." };
  // Trampa invisible: solo la rellenan los robots
  if (web) return { error: "No se ha podido girar." };

  const key = `ruleta:${clientIp(await headers())}`;
  await db.prepare("INSERT INTO rate_hits (key) VALUES (?)").run(key);
  const { n } = (await db.prepare("SELECT COUNT(*) AS n FROM rate_hits WHERE key = ? AND at >= datetime('now', '-3600 seconds')").get(key)) as { n: number };
  if (n > PER_IP_HOUR) return { error: "Hay muchos giros seguidos desde aquí. Espera un rato y vuelve a probar." };

  if (test === true) {
    // De prueba: no se guarda nada; lo que ya ha salido lo cuenta la propia página
    const nums = Array.isArray(input.seen) ? input.seen.filter((x) => typeof x === "number").slice(0, SPINS) : [];
    const { slot, prize } = await draw(group, { bonus: input.bonus === true, nums }, true);
    return { slot, prize, left: Math.max(0, SPINS - 1 - nums.length - (input.bonus === true ? 1 : 0)) };
  }
  if (!OPEN) return { error: "La ruleta abre muy pronto." };

  const jar = await cookies();
  const cookie = jar.get(DEVICE_COOKIE)?.value ?? "";
  const known = cookie && cookie.length <= 64 ? ((await db.prepare("SELECT name, email FROM ruleta_giros WHERE device = ? LIMIT 1").get(cookie)) as Pick<Spin, "name" | "email"> | undefined) : undefined;
  // Quien ya ha girado en este navegador sigue siendo la misma persona, escriba lo que escriba
  const name = known?.name ?? String(input.name ?? "").trim().replace(/\s+/g, " ").slice(0, 80);
  const email = known?.email ?? String(input.email ?? "").replace(/\s+/g, "").toLowerCase();
  if (name.split(" ").length < 2) return { error: "Escribe tu nombre y apellido." };
  if (email.length > 200 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { error: "Revisa tu email: le falta algo (por ejemplo, la @ o el «.com»)." };
  const device = known ? cookie : randomUUID();

  const r = await tx(
    async (): Promise<SpinResult | { error: string }> => {
      // Lo que promete la página de privacidad: los datos se guardan como mucho un año
      await db.prepare("DELETE FROM ruleta_giros WHERE at < datetime('now', '-1 year')").run();
      const had = await spinsOf(device, email);
      if (had.length && had[0].grupo !== group) return { error: "Ya has jugado en la otra ruleta. Solo se puede jugar en una." };
      if (had.length >= SPINS) return { error: `Ya has usado tus ${SPINS} tiradas.` };
      const { slot, num, prize } = await draw(group, { bonus: had.some((g) => g.bono), nums: had.flatMap((g) => (g.cuento === null ? [] : [g.cuento])) }, false);
      await db.prepare("INSERT INTO ruleta_giros (id, grupo, name, email, device, slot, bono, cuento) VALUES (?, ?, ?, ?, ?, ?, ?, ?)").run(newId(), group, name, email, device, slot, prize.bonus ? 1 : 0, num);
      return { slot, prize, left: SPINS - 1 - had.length };
    },
    `u:ruleta:${email}`,
  );
  if (!known && !("error" in r)) jar.set(DEVICE_COOKIE, device, { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 365 * 86400 });
  return r;
}
