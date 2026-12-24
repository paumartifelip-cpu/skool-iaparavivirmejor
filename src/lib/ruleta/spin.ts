import "server-only";
import { randomInt } from "node:crypto";
import { db } from "@/lib/core/db";
import { SLICES, SPINS, type Group, type Past, type Prize, type Story } from "./prizes";

export const DEVICE_COOKIE = "ruleta";
export type Spin = { grupo: Group; name: string; email: string; bono: number; cuento: number | null };

/** Todo lo que ha girado una persona: mismo navegador o mismo email. */
export async function spinsOf(device: string, email: string) {
  return (await db.prepare("SELECT grupo, name, email, bono, cuento FROM ruleta_giros WHERE device = ? OR email = ? ORDER BY at, id").all(device, email)) as Spin[];
}

/**
 * Sortea casilla y, si es normal, un cuento que la persona aún no tenga. El bono toca como mucho una vez por persona.
 * En la prueba solo salen los 5 primeros cuentos, para no regalar la colección entera.
 */
export async function draw(group: Group, had: { bonus: boolean; nums: number[] }, test: boolean): Promise<{ slot: number; num: number | null; prize: Prize }> {
  const free = SLICES[group].map((t, i) => (t && had.bonus ? -1 : i)).filter((i) => i >= 0);
  const slot = free[randomInt(free.length)];
  if (SLICES[group][slot]) return { slot, num: null, prize: { bonus: true, story: null } };
  const all = ((await db.prepare(`SELECT num FROM ruleta_cuentos ${test ? "WHERE num <= 5" : ""} ORDER BY num`).all()) as { num: number }[]).map((r) => r.num);
  const fresh = all.filter((n) => !had.nums.includes(n));
  const from = fresh.length ? fresh : all;
  if (!from.length) throw new Error("No hay cuentos cargados (scripts/ruleta-cuentos.mjs)");
  const num = from[randomInt(from.length)];
  return { slot, num, prize: { bonus: false, story: await story(num) } };
}

async function story(num: number | null): Promise<Story | null> {
  if (num === null) return null;
  return ((await db.prepare("SELECT num, title, ref, body FROM ruleta_cuentos WHERE num = ?").get(num)) as Story | undefined) ?? null;
}

/** Quien vuelve con el mismo navegador sigue donde estaba: su ruleta, sus premios y las tiradas que le quedan. */
export async function pastOf(device: string | undefined): Promise<Past | null> {
  if (!device || device.length > 64) return null;
  const own = (await db.prepare("SELECT email FROM ruleta_giros WHERE device = ? LIMIT 1").get(device)) as { email: string } | undefined;
  if (!own) return null;
  const all = await spinsOf(device, own.email);
  const prizes = await Promise.all(all.map(async (g): Promise<Prize> => ({ bonus: !!g.bono, story: await story(g.cuento) })));
  return { group: all[0].grupo, first: all[0].name.split(" ")[0], left: Math.max(0, SPINS - all.length), prizes };
}
