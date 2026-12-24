import "server-only";
import { randomInt } from "node:crypto";
import { db } from "@/lib/core/db";
import { BONUS_ONE_IN, GIFTS, VIDEOS, VIDEOS_EACH, type Group, type Past, type Prize, type Story } from "./prizes";

export const DEVICE_COOKIE = "ruleta";
/** Mientras está cerrado: quien entró una vez con «?prueba=1» (Pau) sigue en modo prueba aunque abra la dirección normal. «?prueba=0» lo quita. */
export const TEST_COOKIE = "arbol-prueba";
export type Spin = { grupo: Group; name: string; email: string; slot: number; bono: number; cuento: number | null };

/** Todo lo que ha abierto una persona: mismo navegador o mismo email. */
export async function spinsOf(device: string, email: string) {
  return (await db.prepare("SELECT grupo, name, email, slot, bono, cuento FROM ruleta_giros WHERE device = ? OR email = ? ORDER BY at, id").all(device, email)) as Spin[];
}

/**
 * Sortea lo que lleva un regalo: el bono, un vídeo o un cuento que la persona aún no tenga. Con los cinco abiertos salen siempre VIDEOS_EACH vídeos. El bono toca como mucho una vez por persona.
 * En la prueba solo salen los 5 primeros cuentos, para no regalar la colección entera.
 */
export async function draw(group: Group, had: { bonus: boolean; nums: number[] }, test: boolean): Promise<{ num: number | null; bonus: boolean; story: Story | null }> {
  const oneIn = had.bonus ? 0 : BONUS_ONE_IN[group];
  if (oneIn && randomInt(oneIn) === 0) return { num: null, bonus: true, story: null };
  const videos = VIDEOS_EACH - had.nums.filter((n) => n > 1000).length;
  const left = GIFTS - had.nums.length - (had.bonus ? 1 : 0);
  if (videos > 0 && randomInt(Math.max(1, left)) < videos) {
    const fresh = VIDEOS.filter((v) => !had.nums.includes(v.num));
    const v = fresh[randomInt(fresh.length)];
    return { num: v.num, bonus: false, story: v };
  }
  const all = ((await db.prepare(`SELECT num FROM ruleta_cuentos ${test ? "WHERE num <= 5" : ""} ORDER BY num`).all()) as { num: number }[]).map((r) => r.num);
  const fresh = all.filter((n) => !had.nums.includes(n));
  const from = fresh.length ? fresh : all;
  if (!from.length) throw new Error("No hay cuentos cargados (scripts/ruleta-cuentos.mjs)");
  const num = from[randomInt(from.length)];
  return { num, bonus: false, story: await story(num) };
}

async function story(num: number | null): Promise<Story | null> {
  if (num === null) return null;
  const video = VIDEOS.find((v) => v.num === num);
  if (video) return video;
  return ((await db.prepare("SELECT num, title, ref, body FROM ruleta_cuentos WHERE num = ?").get(num)) as Story | undefined) ?? null;
}

/** Quien vuelve con el mismo navegador sigue donde estaba: sus regalos abiertos y los que le quedan. */
export async function pastOf(device: string | undefined): Promise<Past | null> {
  if (!device || device.length > 64) return null;
  const own = (await db.prepare("SELECT email FROM ruleta_giros WHERE device = ? LIMIT 1").get(device)) as { email: string } | undefined;
  if (!own) return null;
  const all = await spinsOf(device, own.email);
  const prizes = await Promise.all(all.map(async (g): Promise<Prize> => ({ gift: g.slot, bonus: !!g.bono, story: await story(g.cuento) })));
  return { group: all[0].grupo, first: all[0].name.split(" ")[0], prizes };
}
