"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/auth";
import { audit } from "@/lib/auth/audit";
import { db } from "@/lib/core/db";
import { guard, UserError } from "@/lib/core/errors";
import { stillCharged } from "@/lib/billing/membership";

/** Dar acceso libre o borrar la cuenta no para el cobro de Stripe: primero hay que cancelar su suscripción. */
async function mustNotBePaying(userId: string) {
  if (await stillCharged(userId))
    throw new UserError("Esta persona está pagando una suscripción y se le seguiría cobrando. Cancélala antes en Stripe (Clientes → su email → Cancelar suscripción) y vuelve a probar.");
}

/** Pau da o quita el acceso libre a un alumno (libre = entra siempre; pago = entra mientras pague). */
async function setMemberAccessImpl(userId: string, access: string) {
  const me = await requireAdmin();
  if (access !== "libre" && access !== "pago") throw new UserError("Opción no válida.");
  if (userId === me.id) throw new UserError("Tú entras siempre.");
  if (access === "libre") await mustNotBePaying(userId);
  const r = await db.prepare("UPDATE users SET access = ? WHERE id = ? AND role <> 'admin'").run(access, userId);
  if (!r.changes) throw new UserError("Ese miembro no existe.");
  await audit(me.id, access === "libre" ? "acceso-libre-dado" : "acceso-libre-quitado", userId);
  revalidatePath("/members");
}
export async function setMemberAccess(...a: Parameters<typeof setMemberAccessImpl>) {
  return guard(setMemberAccessImpl, a);
}
