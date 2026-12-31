"use server";

import { revalidatePath } from "next/cache";
import { canEnter, getCurrentUser, requireAdmin } from "@/lib/auth/auth";
import { audit } from "@/lib/auth/audit";
import { PAYING_SQL, TRIO, trioLeft, type TrioLeft } from "@/lib/billing/trio";
import { db, newId, tx } from "@/lib/core/db";
import { sendWelcomeEmail } from "@/lib/core/email";
import { guard, UserError } from "@/lib/core/errors";

/** La pantalla de espera pregunta cada poco si ya puede entrar. */
export async function trioStatus(): Promise<{ open: true } | { left: TrioLeft }> {
  const user = await getCurrentUser();
  if (!user || canEnter(user)) return { open: true };
  return { left: await trioLeft(user.id) };
}

/** Pau dice con quién va cada uno: en un grupo que ya existe, en uno nuevo («nuevo») o en ninguno (null). */
async function setTrioGroupImpl(userId: string, grupo: string | null) {
  const me = await requireAdmin();
  if (typeof userId !== "string" || (grupo !== null && typeof grupo !== "string")) throw new UserError("Datos no válidos.");
  await tx(async () => {
    const row = (await db.prepare("SELECT u.trio_wait AS w FROM trios t JOIN users u ON u.id = t.user_id WHERE t.user_id = ?").get(userId)) as { w: number } | undefined;
    if (!row) throw new UserError("Esa persona ya no está en la lista.");
    if (!row.w) throw new UserError("Esa persona ya está dentro de la escuela.");
    if (grupo && grupo !== "nuevo") {
      const { n } = (await db.prepare("SELECT COUNT(*) AS n FROM trios WHERE grupo = ? AND user_id <> ?").get(grupo, userId)) as { n: number };
      if (!n) throw new UserError("Ese grupo ya no existe.");
      if (n >= TRIO) throw new UserError("Ese grupo ya tiene 3 personas.");
    }
    await db.prepare("UPDATE trios SET grupo = ? WHERE user_id = ?").run(grupo === "nuevo" ? newId() : grupo, userId);
  }, "trios");
  await audit(me.id, "3x2-grupo", userId);
  revalidatePath("/members/3x2");
}
export async function setTrioGroup(...a: Parameters<typeof setTrioGroupImpl>) {
  return guard(setTrioGroupImpl, a);
}

/** Pau valida un grupo: entran sus personas y les llega el correo de bienvenida. Si no son 3 pagando, solo con `anyway`. */
async function openTrioImpl(grupo: string, anyway: boolean) {
  const me = await requireAdmin();
  if (typeof grupo !== "string" || !grupo) throw new UserError("Datos no válidos.");
  const people = await tx(async () => {
    const all = (await db
      .prepare(`SELECT u.id, u.name, u.email, u.trio_wait AS w FROM trios t JOIN users u ON u.id = t.user_id WHERE t.grupo = ? AND ${PAYING_SQL}`)
      .all(grupo)) as { id: string; name: string; email: string; w: number }[];
    if (all.length < TRIO && anyway !== true) throw new UserError("Todavía no han pagado los tres.");
    const now = all.filter((p) => p.w);
    for (const p of now) {
      await db.prepare("UPDATE users SET trio_wait = 0 WHERE id = ?").run(p.id);
      await db.prepare("UPDATE trios SET ok_at = datetime('now') WHERE user_id = ?").run(p.id);
    }
    return now;
  }, "trios");
  if (!people.length) throw new UserError("En ese grupo no queda nadie esperando.");
  await audit(me.id, "3x2-validado", people.map((p) => p.id).join(","));
  await Promise.all(people.map((p) => sendWelcomeEmail(p.email, p.name).catch(() => false)));
  revalidatePath("/members/3x2");
}
export async function openTrio(...a: Parameters<typeof openTrioImpl>) {
  return guard(openTrioImpl, a);
}
