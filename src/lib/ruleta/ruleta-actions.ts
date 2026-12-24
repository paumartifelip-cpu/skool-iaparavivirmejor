"use server";

import { randomUUID } from "node:crypto";
import { cookies, headers } from "next/headers";
import { clientIp } from "@/lib/auth/client-ip";
import { db, newId } from "@/lib/core/db";
import { OPEN, SLICES, type Group, type SpinResult } from "./prizes";
import { DEVICE_COOKIE, draw, pastSpin } from "./spin";

/** Giros por conexión cada hora: caben muchas personas en el mismo wifi, pero no un robot. */
const PER_IP_HOUR = 60;
const USED = "Ya has girado la ruleta. Solo se puede una vez por persona.";

/** Un giro. Abierta a cualquiera (sin sesión): el premio lo decide siempre el servidor. */
export async function spinWheel(group: Group, rawName: string, rawEmail: string, web: string, test: boolean): Promise<SpinResult | { error: string }> {
  if (typeof group !== "string" || !Object.hasOwn(SLICES, group)) return { error: "Elige primero si estás en Skool." };
  // Trampa invisible: solo la rellenan los robots
  if (web) return { error: "No se ha podido girar." };
  const name = String(rawName ?? "").trim().replace(/\s+/g, " ").slice(0, 80);
  const email = String(rawEmail ?? "").replace(/\s+/g, "").toLowerCase();
  if (name.split(" ").length < 2) return { error: "Escribe tu nombre y apellido." };
  if (email.length > 200 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { error: "Revisa tu email: le falta algo (por ejemplo, la @ o el «.com»)." };

  const key = `ruleta:${clientIp(await headers())}`;
  await db.prepare("INSERT INTO rate_hits (key) VALUES (?)").run(key);
  const { n } = (await db.prepare("SELECT COUNT(*) AS n FROM rate_hits WHERE key = ? AND at >= datetime('now', '-3600 seconds')").get(key)) as { n: number };
  if (n > PER_IP_HOUR) return { error: "Hay muchos giros seguidos desde aquí. Espera un rato y vuelve a probar." };

  if (test === true) {
    const { slot, bonus, story } = await draw(group, true);
    return { slot, bonus, story };
  }
  if (!OPEN) return { error: "La ruleta abre muy pronto." };

  // Un giro por persona entre las DOS ruletas: mismo navegador o mismo email (los dos son únicos en la tabla)
  const jar = await cookies();
  const old = jar.get(DEVICE_COOKIE)?.value;
  if (await pastSpin(old)) return { error: USED };
  const device = randomUUID();
  // Lo que promete la página de privacidad: los datos se guardan como mucho un año
  await db.prepare("DELETE FROM ruleta_giros WHERE at < datetime('now', '-1 year')").run();
  const { slot, bonus, story, num } = await draw(group, false);
  const { changes } = await db
    .prepare("INSERT INTO ruleta_giros (id, grupo, name, email, device, slot, bono, cuento) VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT DO NOTHING")
    .run(newId(), group, name, email, device, slot, bonus ? 1 : 0, num);
  if (!changes) return { error: USED };
  jar.set(DEVICE_COOKIE, device, { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 365 * 86400 });
  return { slot, bonus, story };
}
