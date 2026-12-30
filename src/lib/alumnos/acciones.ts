"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/auth";
import { StripeError } from "@/lib/billing/stripe";
import { traerStripe } from "./datos";

/** Vuelve a leer los cobros de Stripe (solo lee: no cambia nada allí). Devuelve el fallo en palabras, o null si ha ido bien. */
export async function actualizarStripe(): Promise<string | null> {
  await requireAdmin();
  try {
    await traerStripe();
  } catch (e) {
    console.error("alumnos: no se ha podido leer Stripe", (e as Error).message);
    if (e instanceof StripeError && (e.status === 401 || e.status === 403)) return "La llave de Stripe de la escuela no tiene permiso para leer los cobros. Ves los datos de la última vez.";
    return "Stripe no ha contestado. Ves los datos de la última vez; prueba dentro de un rato.";
  }
  revalidatePath("/alumnos");
  return null;
}
