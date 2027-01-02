"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/auth";
import { clientIp } from "@/lib/auth/client-ip";
import { db, newId } from "@/lib/core/db";
import { defer } from "@/lib/core/defer";
import { confirmar } from "./avisos";
import { evento } from "./datos";

const PER_IP_HOUR = 10;
/** Más alto: en los móviles, mucha gente comparte la misma dirección. */
const JOINS_PER_IP_HOUR = 200;

const cleanName = (x: string) => String(x ?? "").trim().replace(/\s+/g, " ").slice(0, 80);
const cleanDevice = (x: string) => (/^[\w-]{8,64}$/.test(String(x)) ? String(x) : null);

async function tooMany(what: string, max: number) {
  const key = `${what}:${clientIp(await headers())}`;
  await db.prepare("INSERT INTO rate_hits (key) VALUES (?)").run(key);
  const { n } = (await db.prepare("SELECT COUNT(*) AS n FROM rate_hits WHERE key = ? AND at >= datetime('now', '-3600 seconds')").get(key)) as { n: number };
  return n > max;
}

/** Reserva la plaza. Es pública: no pide cuenta. Si repite desde el mismo navegador, solo cambian sus datos. El correo es para los avisos (avisos.ts). */
export async function apuntarme(name: string, email: string, device: string, zone: string): Promise<string | null> {
  const who = cleanName(name);
  const dev = cleanDevice(device);
  if (!who) return "Escribe tu nombre.";
  const mail = String(email ?? "").trim().toLowerCase();
  if (mail.length > 200 || !/^[^\s@<>",;]+@[^\s@<>",;]+\.[^\s@<>",;.]{2,}$/.test(mail)) return "Mira tu correo: parece que falta algo.";
  if (!dev) return "No se ha podido apuntar. Recarga la página y prueba otra vez.";
  const e = await evento();
  if (!e || Date.now() > e.closes) return "Esta clase ya no está abierta.";
  if (await tooMany("apuntarme", JOINS_PER_IP_HOUR)) return "Hay mucha gente apuntándose desde aquí. Espera un rato y prueba otra vez.";
  const tz = /^[\w+/-]{1,60}$/.test(String(zone)) ? String(zone) : "";
  await db
    .prepare("INSERT INTO evento_apuntados (id, evento, device, name, zone, email) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (evento, device) DO UPDATE SET name = excluded.name, zone = excluded.zone, email = excluded.email, avisos = 1")
    .run(newId(), e.id, dev, who, tz, mail);
  defer(() => confirmar(dev));
  return null;
}

/** Alguien cuenta su problema antes de la clase. Es pública: no pide cuenta. Devuelve el fallo en palabras, o null si ha ido bien. */
export async function contarProblema(name: string, problem: string, device: string): Promise<string | null> {
  const who = cleanName(name);
  const text = String(problem ?? "").trim().slice(0, 2000);
  if (!who) return "Escribe tu nombre.";
  if (text.length < 10) return "Cuéntalo con alguna palabra más.";
  const e = await evento();
  if (!e) return "Ahora mismo no hay ninguna clase abierta.";
  if (await tooMany("problema", PER_IP_HOUR)) return "Has enviado muchos seguidos. Espera un rato y prueba otra vez.";
  await db.prepare("INSERT INTO evento_problemas (id, evento, name, problem, device) VALUES (?, ?, ?, ?, ?)").run(newId(), e.id, who, text, cleanDevice(device));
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

export async function borrarApuntado(id: string) {
  await requireAdmin();
  await db.prepare("DELETE FROM evento_apuntados WHERE id = ?").run(String(id));
  revalidatePath("/problemas");
}
