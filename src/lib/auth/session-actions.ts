"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { closeSession, getCurrentUser, renewSession, requireUser, revokeOtherSessions } from "@/lib/auth/auth";
import { audit } from "@/lib/auth/audit";
import { db } from "@/lib/core/db";
import { guard } from "@/lib/core/errors";

/** El navegador la llama como mucho una vez al día: si entras a menudo, la sesión no caduca nunca. */
export async function keepSessionAlive() {
  if (await getCurrentUser()) await renewSession();
}

async function closeDeviceImpl(id: string) {
  const user = await requireUser();
  if (await closeSession(user.id, id)) await audit(user.id, "cerrar-dispositivo");
  revalidatePath("/perfil");
}

async function closeOtherDevicesImpl() {
  const user = await requireUser();
  await revokeOtherSessions(user.id);
  await audit(user.id, "cerrar-otros-dispositivos");
  revalidatePath("/perfil");
}

async function setEmailAlertsImpl(on: boolean) {
  // Sin requireUser: quien ya no tiene acceso también tiene que poder dejar de recibir correos
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  await db.prepare("UPDATE users SET email_alerts = ? WHERE id = ?").run(on ? 1 : 0, user.id);
  revalidatePath("/perfil");
  revalidatePath("/suscripcion");
}

export async function closeDevice(...args: Parameters<typeof closeDeviceImpl>) {
  return guard(closeDeviceImpl, args);
}
export async function closeOtherDevices() {
  return guard(closeOtherDevicesImpl, []);
}
export async function setEmailAlerts(...args: Parameters<typeof setEmailAlertsImpl>) {
  return guard(setEmailAlertsImpl, args);
}
