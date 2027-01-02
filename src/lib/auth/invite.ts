import "server-only";
import { randomInt, timingSafeEqual } from "node:crypto";
import { headers } from "next/headers";
import { accesoByCode, accesoCerrado, type Acceso, type Cerrado } from "@/lib/auth/accesos";
import { clientIp } from "@/lib/auth/client-ip";
import { db } from "@/lib/core/db";

/**
 * Enlace de invitación: Pau lo pasa por WhatsApp y quien lo abre se crea la cuenta y entra sin esperar a que le acepten.
 * Es uno solo para todos (como el enlace de un grupo de WhatsApp). Si se filtra, Pau lo cambia y el viejo deja de valer.
 * Vacío = invitaciones apagadas.
 */
const KEY = "invite_code";

/** Los tres enlaces: «libre» (gratis para siempre, alumnos de la antigua Skool) y las pruebas gratis de 7 días y de 1 mes (Pau, 17-12-2026). */
export type InviteKind = "libre" | "7" | "30";
export const INVITE_KINDS: InviteKind[] = ["libre", "7", "30"];
/** Días gratis de cada enlace de prueba (después, para seguir, hay que pagar). */
export const TRIAL_DAYS: Record<InviteKind, number> = { libre: 0, "7": 7, "30": 30 };
const keyOf = (k: InviteKind) => (k === "libre" ? KEY : `${KEY}_${k}`);

/** El código anterior: sigue abriendo la puerta (por si ya se ha mandado) hasta que Pau pulse «Cambiar» o «Apagar». */
const OLD = "invite_code_old";

/** Seis cifras: serio, corto y fácil de dictar («…/invitacion/482715»). Que nadie lo adivine probando lo frena FAILS_PER_HOUR. */
export const newInviteCode = () => String(randomInt(100000, 1000000));

/** Enlaces equivocados que se aguantan por conexión cada hora. Pasados esos, desde ahí no abre ninguno hasta que pase el rato. */
const FAILS_PER_HOUR = 30;

/** El código actual («» si está apagado). La primera vez que Pau lo mira se crea uno. */
export async function inviteCode(createIfMissing = false, kind: InviteKind = "libre"): Promise<string> {
  const k = keyOf(kind);
  const r = (await db.prepare("SELECT value FROM app_meta WHERE key = ?").get(k)) as { value: string } | undefined;
  if (r) return r.value;
  if (!createIfMissing) return "";
  const code = await freshCode();
  await db.prepare("INSERT INTO app_meta (key, value) VALUES (?, ?) ON CONFLICT (key) DO NOTHING").run(k, code);
  return ((await db.prepare("SELECT value FROM app_meta WHERE key = ?").get(k)) as { value: string }).value;
}

/** Un código que no use ya otro enlace (cada código dice a qué enlace pertenece). */
export async function freshCode(): Promise<string> {
  for (;;) {
    const code = newInviteCode();
    if (!(await db.prepare("SELECT 1 FROM app_meta WHERE key LIKE 'invite_code%' AND value = ?").get(code))) return code;
  }
}

export async function setInviteCode(code: string, kind: InviteKind = "libre") {
  await db.prepare("INSERT INTO app_meta (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value").run(keyOf(kind), code);
  if (kind === "libre") await db.prepare("DELETE FROM app_meta WHERE key = ?").run(OLD);
}

/** ¿Este código abre la puerta, y de qué enlace es? null = no vale. (comparación en tiempo constante; da igual si lo escriben en mayúsculas) */
export async function inviteValid(raw: unknown): Promise<InviteKind | null> {
  if (typeof raw !== "string" || raw.length > 64) return null;
  const code = Buffer.from(raw.trim().toLowerCase());
  const rows = (await db
    .prepare("SELECT key, value FROM app_meta WHERE key IN (?, ?, ?, ?) AND value <> ''")
    .all(KEY, OLD, keyOf("7"), keyOf("30"))) as { key: string; value: string }[];
  if (!rows.length) return null;
  const key = `invite-fail:${clientIp(await headers())}`;
  const { n } = (await db.prepare("SELECT COUNT(*) AS n FROM rate_hits WHERE key = ? AND at >= datetime('now', '-3600 seconds')").get(key)) as { n: number };
  if (Number(n) >= FAILS_PER_HOUR) return null;
  let hit: InviteKind | null = null;
  for (const r of rows) {
    const g = Buffer.from(r.value);
    if (g.length === code.length && timingSafeEqual(g, code)) hit = r.key === keyOf("7") ? "7" : r.key === keyOf("30") ? "30" : "libre";
  }
  if (hit) return hit;
  await db.prepare("INSERT INTO rate_hits (key) VALUES (?)").run(key);
  return null;
}

/** Lo que hay detrás de un enlace: uno de los tres generales, o un acceso con nombre (abierto o ya cerrado). null = no existe. */
export type Puerta = { kind: InviteKind; days: number; acceso: null; cerrado: null } | { kind: "acceso"; days: number; acceso: Acceso; cerrado: Cerrado | null };
export async function puertaDe(raw: unknown): Promise<Puerta | null> {
  if (typeof raw !== "string" || raw.length > 64) return null;
  const code = raw.trim();
  if (/^\d{8}$/.test(code)) {
    const key = `invite-fail:${clientIp(await headers())}`;
    const { n } = (await db.prepare("SELECT COUNT(*) AS n FROM rate_hits WHERE key = ? AND at >= datetime('now', '-3600 seconds')").get(key)) as { n: number };
    if (Number(n) >= FAILS_PER_HOUR) return null;
    const a = await accesoByCode(code);
    if (a) return { kind: "acceso", days: Number(a.days), acceso: a, cerrado: await accesoCerrado(a) };
  }
  const kind = await inviteValid(code);
  return kind && { kind, days: TRIAL_DAYS[kind], acceso: null, cerrado: null };
}

/** Los últimos que han entrado con el enlace (para que Pau los vea en Miembros). */
export async function recentInviteJoins(limit = 8) {
  return (await db
    .prepare(
      `SELECT u.id, u.name, a.at FROM audit_log a JOIN users u ON u.id = a.user_id
       WHERE a.action = 'alta-con-enlace' ORDER BY a.at DESC LIMIT ${Math.max(1, Math.min(50, limit))}`,
    )
    .all()) as { id: string; name: string; at: string }[];
}
