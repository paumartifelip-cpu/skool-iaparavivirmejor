import "server-only";
import { randomInt, timingSafeEqual } from "node:crypto";
import { headers } from "next/headers";
import { clientIp } from "@/lib/auth/client-ip";
import { db } from "@/lib/core/db";

/**
 * Enlace de invitación: Pau lo pasa por WhatsApp y quien lo abre se crea la cuenta y entra sin esperar a que le acepten.
 * Es uno solo para todos (como el enlace de un grupo de WhatsApp). Si se filtra, Pau lo cambia y el viejo deja de valer.
 * Vacío = invitaciones apagadas.
 */
const KEY = "invite_code";

// Sin tildes ni eñes: el enlace se ve igual en cualquier móvil y se puede dictar por teléfono.
const WORDS =
  "abeja aceituna acuarela almendra amapola arcoiris ardilla arena aurora avellana bicicleta bosque brujula caballo calabaza campana canela canguro caramelo castillo cereza cerezo chocolate cohete colibri cometa conejo coral delfin diamante dibujo elefante erizo esmeralda espiga estrella faro farola fuente galleta gaviota girasol guitarra helado jazmin jirafa koala laguna lavanda libreta limon linterna luciernaga maleta manzana margarita marinero mariposa melon molino montana naranja nube olivo palmera paraguas piano pimiento pincel pinguino planeta playa pradera puente reloj roble romero sandia satelite sendero sombrero tambor teatro tesoro tomate tomillo tortuga tostada velero ventana violin volcan zanahoria".split(" ");

/** Corto y fácil de leer: «girasol-4827». Que nadie lo adivine probando lo frena FAILS_PER_HOUR. */
export const newInviteCode = () => `${WORDS[randomInt(WORDS.length)]}-${randomInt(1000, 10000)}`;

/** Enlaces equivocados que se aguantan por conexión cada hora. Pasados esos, desde ahí no abre ninguno hasta que pase el rato. */
const FAILS_PER_HOUR = 30;

/** El código actual («» si está apagado). La primera vez que Pau lo mira se crea uno. */
export async function inviteCode(createIfMissing = false): Promise<string> {
  const r = (await db.prepare("SELECT value FROM app_meta WHERE key = ?").get(KEY)) as { value: string } | undefined;
  if (r) return r.value;
  if (!createIfMissing) return "";
  const code = newInviteCode();
  await db.prepare("INSERT INTO app_meta (key, value) VALUES (?, ?) ON CONFLICT (key) DO NOTHING").run(KEY, code);
  return ((await db.prepare("SELECT value FROM app_meta WHERE key = ?").get(KEY)) as { value: string }).value;
}

export async function setInviteCode(code: string) {
  await db.prepare("INSERT INTO app_meta (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value").run(KEY, code);
}

/** ¿Este código abre la puerta? (comparación en tiempo constante; da igual si lo escriben en mayúsculas) */
export async function inviteValid(raw: unknown): Promise<boolean> {
  if (typeof raw !== "string" || raw.length > 64) return false;
  const code = Buffer.from(raw.trim().toLowerCase());
  const cur = Buffer.from(await inviteCode());
  if (!cur.length) return false;
  const key = `invite-fail:${clientIp(await headers())}`;
  const { n } = (await db.prepare("SELECT COUNT(*) AS n FROM rate_hits WHERE key = ? AND at >= datetime('now', '-3600 seconds')").get(key)) as { n: number };
  if (Number(n) >= FAILS_PER_HOUR) return false;
  if (cur.length === code.length && timingSafeEqual(cur, code)) return true;
  await db.prepare("INSERT INTO rate_hits (key) VALUES (?)").run(key);
  return false;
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
