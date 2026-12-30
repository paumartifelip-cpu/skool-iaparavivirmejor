import "server-only";
import { getCurrentUser } from "@/lib/auth/auth";
import { stripe } from "@/lib/billing/stripe";
import { db } from "@/lib/core/db";
import { leerStripe } from "./leer-stripe";
import type { Datos } from "./tipos";
import { unir, type Skool, type Stripe } from "./unir";

/**
 * alumnos.paumartifelip.com: los datos viven en app_meta, no en el repositorio (es público).
 *  · «alumnos_skool»: la lista de miembros de Skool (Skool no deja leerla sola: se guarda con scripts/alumnos.mjs).
 *  · «alumnos_stripe»: cobros y suscripciones; se leen otra vez de Stripe con el botón «Actualizar» o al entrar si son viejos.
 *  · «alumnos_cambio»: cuántos dólares vale cada moneda.
 */
export const ALUMNOS_URL = "https://alumnos.paumartifelip.com";
const CLAVES = ["alumnos_skool", "alumnos_stripe", "alumnos_cambio"] as const;

/** Solo Pau. Devuelve null si quien mira no es él (o no ha entrado). */
export async function soyPau() {
  const user = await getCurrentUser();
  return user?.role === "admin" ? user : null;
}

export async function datosAlumnos(): Promise<Datos | null> {
  // Se comprueba también aquí: estos datos no salen por ningún camino sin ser Pau
  if (!(await soyPau())) return null;
  const rows = (await db.prepare(`SELECT key, value FROM app_meta WHERE key IN (${CLAVES.map(() => "?").join()})`).all(...CLAVES)) as { key: string; value: string }[];
  const de = <T,>(k: (typeof CLAVES)[number]) => {
    const v = rows.find((r) => r.key === k)?.value;
    return v ? (JSON.parse(v) as T) : null;
  };
  const skool = de<Skool>("alumnos_skool");
  const cobros = de<Stripe>("alumnos_stripe");
  return skool && cobros ? unir(skool, cobros, de<Record<string, number>>("alumnos_cambio") ?? {}) : null;
}

const guarda = (key: string, value: unknown) =>
  db.prepare("INSERT INTO app_meta (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value").run(key, JSON.stringify(value));

/** El cambio del día (Banco Central Europeo). Si no contesta, se queda el que había. */
async function leerCambio(): Promise<Record<string, number> | null> {
  try {
    const r = await fetch("https://api.frankfurter.dev/v1/latest?base=USD&symbols=EUR,MXN", { signal: AbortSignal.timeout(6000) });
    const { rates } = (await r.json()) as { rates: Record<string, number> };
    const out = Object.fromEntries(Object.entries(rates).filter(([, v]) => v > 0).map(([k, v]) => [k.toLowerCase(), Number((1 / v).toFixed(5))]));
    return out.eur && out.mxn ? out : null;
  } catch {
    return null;
  }
}

export async function traerStripe() {
  const [nuevo, cambio] = await Promise.all([leerStripe((path, params) => stripe("GET", path, params)), leerCambio()]);
  // Una respuesta vacía no borra lo que ya había
  if (!nuevo.cobros.length || !nuevo.suscripciones.length) throw new Error("Stripe no ha devuelto cobros");
  await guarda("alumnos_stripe", nuevo);
  if (cambio) await guarda("alumnos_cambio", cambio);
}
