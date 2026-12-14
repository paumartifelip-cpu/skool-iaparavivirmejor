"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/auth";
import { audit } from "@/lib/auth/audit";
import { db } from "@/lib/core/db";
import { guard, UserError } from "@/lib/core/errors";

/** Pau da o quita el acceso libre a un alumno (libre = entra siempre; pago = entra mientras pague). */
async function setMemberAccessImpl(userId: string, access: string) {
  const me = await requireAdmin();
  if (access !== "libre" && access !== "pago") throw new UserError("Opción no válida.");
  if (userId === me.id) throw new UserError("Tú entras siempre.");
  const r = await db.prepare("UPDATE users SET access = ? WHERE id = ? AND role <> 'admin'").run(access, userId);
  if (!r.changes) throw new UserError("Ese miembro no existe.");
  await audit(me.id, access === "libre" ? "acceso-libre-dado" : "acceso-libre-quitado", userId);
  revalidatePath("/members");
}
export async function setMemberAccess(...a: Parameters<typeof setMemberAccessImpl>) {
  return guard(setMemberAccessImpl, a);
}
