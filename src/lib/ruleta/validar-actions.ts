"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/auth";
import { db } from "@/lib/core/db";

/** Solo Pau: marca un premio gordo como validado (ya ha visto la foto y el número cuadra), o lo deshace. */
export async function validatePrize(id: string, yes: boolean) {
  await requireAdmin();
  await db.prepare(`UPDATE ruleta_giros SET validado = ${yes === true ? "datetime('now')" : "NULL"} WHERE id = ? AND codigo IS NOT NULL`).run(String(id));
  revalidatePath("/members/regalos");
}
