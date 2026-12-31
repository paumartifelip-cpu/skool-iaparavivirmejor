"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/auth";
import { clientIp } from "@/lib/auth/client-ip";
import { db, newId } from "@/lib/core/db";
import { evento } from "./datos";

const PER_IP_HOUR = 10;

/** Alguien cuenta su problema antes de la clase. Es pública: no pide cuenta. Devuelve el fallo en palabras, o null si ha ido bien. */
export async function contarProblema(name: string, problem: string): Promise<string | null> {
  const who = String(name ?? "").trim().replace(/\s+/g, " ").slice(0, 80);
  const text = String(problem ?? "").trim().slice(0, 2000);
  if (!who) return "Escribe tu nombre.";
  if (text.length < 10) return "Cuéntalo con alguna palabra más.";
  const e = await evento();
  if (!e) return "Ahora mismo no hay ninguna clase abierta.";
  const key = `problema:${clientIp(await headers())}`;
  await db.prepare("INSERT INTO rate_hits (key) VALUES (?)").run(key);
  const { n } = (await db.prepare("SELECT COUNT(*) AS n FROM rate_hits WHERE key = ? AND at >= datetime('now', '-3600 seconds')").get(key)) as { n: number };
  if (n > PER_IP_HOUR) return "Has enviado muchos seguidos. Espera un rato y prueba otra vez.";
  await db.prepare("INSERT INTO evento_problemas (id, evento, name, problem) VALUES (?, ?, ?, ?)").run(newId(), e.id, who, text);
  return null;
}

export async function marcarProblema(id: string, done: boolean) {
  await requireAdmin();
  await db.prepare("UPDATE evento_problemas SET done = ? WHERE id = ?").run(done ? 1 : 0, String(id));
  revalidatePath("/problemas");
}

export async function borrarProblema(id: string) {
  await requireAdmin();
  await db.prepare("DELETE FROM evento_problemas WHERE id = ?").run(String(id));
  revalidatePath("/problemas");
}
