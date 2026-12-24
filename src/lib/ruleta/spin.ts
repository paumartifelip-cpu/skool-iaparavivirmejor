import "server-only";
import { randomInt } from "node:crypto";
import { db } from "@/lib/core/db";
import { SLICES, type Group, type SpinResult, type Story } from "./prizes";

export const DEVICE_COOKIE = "ruleta";

/** Sortea casilla y, si es normal, cuento. En la prueba solo salen los 5 primeros, para no regalar la colección entera. */
export async function draw(group: Group, test: boolean): Promise<SpinResult & { num: number | null }> {
  const slot = randomInt(SLICES[group].length);
  if (SLICES[group][slot]) return { slot, bonus: true, story: null, num: null };
  const all = (await db.prepare(`SELECT num FROM ruleta_cuentos ${test ? "WHERE num <= 5" : ""} ORDER BY num`).all()) as { num: number }[];
  if (!all.length) throw new Error("No hay cuentos cargados (scripts/ruleta-cuentos.mjs)");
  const { num } = all[randomInt(all.length)];
  return { slot, bonus: false, story: await story(num), num };
}

async function story(num: number | null): Promise<Story | null> {
  if (num === null) return null;
  return ((await db.prepare("SELECT title, ref, body FROM ruleta_cuentos WHERE num = ?").get(num)) as Story | undefined) ?? null;
}

/** Lo que ya le tocó a este navegador, para enseñárselo otra vez en lugar de dejarle girar. */
export async function pastSpin(device: string | undefined): Promise<(SpinResult & { group: Group }) | null> {
  if (!device || device.length > 64) return null;
  const r = (await db.prepare("SELECT grupo, slot, bono, cuento FROM ruleta_giros WHERE device = ?").get(device)) as
    | { grupo: Group; slot: number; bono: number; cuento: number | null }
    | undefined;
  return r ? { group: r.grupo, slot: r.slot, bonus: !!r.bono, story: await story(r.cuento) } : null;
}
