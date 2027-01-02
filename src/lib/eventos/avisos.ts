import "server-only";
import { db } from "@/lib/core/db";
import { evento, EVENTOS_URL, type Evento } from "./datos";

/**
 * Los avisos por correo de las clases de eventos.paumartifelip.com (Pau, 02-01-2027): al reservar la plaza y 6 h, 3 h, 2 h,
 * 1 h, 30, 20, 10 y 5 minutos antes, y al empezar. Los manda solos el «despertador» de cada minuto (worker.mjs → /api/cron/eventos).
 * Cada aviso se apunta en evento_avisos antes de mandarlo: aunque se llame dos veces, nadie lo recibe repetido.
 */
export const AVISOS: [minutes: number, when: string][] = [
  [360, "Empieza en 6 horas"], [180, "Empieza en 3 horas"], [120, "Empieza en 2 horas"], [60, "Empieza en 1 hora"],
  [30, "Empieza en 30 minutos"], [20, "Empieza en 20 minutos"], [10, "Empieza en 10 minutos"], [5, "Empieza en 5 minutos"],
  [0, "Ya hemos empezado"],
];
/** Un aviso que no ha podido salir se intenta otra vez cada minuto, hasta 4 minutos tarde. Después ya no diría la verdad. */
const GRACE = 4 * 60e3;
const RESERVA = "reserva";
const BATCH = 100; // lo máximo por llamada en Resend
const ROW = "a.id, lower(a.email) AS email, a.name, a.zone";
type Persona = { id: string; email: string; name: string; zone: string };

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** «Sábado 2 de enero, 12:00 (tu hora)», en la zona de quien lo recibe. */
function hora(start: number, zone: string) {
  const f = (timeZone: string) => new Intl.DateTimeFormat("es-ES", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone }).format(start);
  let s: string;
  try { s = zone ? `${f(zone)} (tu hora)` : `${f("Europe/Madrid")} (hora de España)`; } catch { s = `${f("Europe/Madrid")} (hora de España)`; }
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** El nombre lo escribe cualquiera en una página pública: al correo solo pasa la primera palabra, y solo letras. */
const pila = (name: string) => (name.split(" ")[0].match(/^[\p{L}\p{M}'’-]{1,20}$/u)?.[0] ?? "");

export function correo(e: Evento, p: Persona, aviso: string) {
  const min = aviso === RESERVA ? null : Number(aviso);
  const head = min === null ? "Tu plaza está reservada" : AVISOS.find(([m]) => m === min)![1];
  const who = pila(p.name);
  const body = min === null ? "Te avisaremos por correo antes de empezar. Guarda este mensaje: con el botón entras en la clase." : min === 0 ? "Entra ahora: te estamos esperando." : "A esa hora, toca el botón para entrar.";
  const link = `${EVENTOS_URL}/entrar`;
  const off = `${EVENTOS_URL}/baja?p=${encodeURIComponent(p.id)}`;
  const when = hora(e.start, p.zone);
  const html = `<!doctype html><html lang="es"><body style="margin:0;padding:20px 12px;background:#f2f2f6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#14161f">
<div style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:24px;padding:28px 24px">
<p style="margin:0 0 14px;font-size:16px;font-weight:700">Clases en directo con Pau Martí</p>
<h1 style="margin:0 0 14px;font-size:32px;line-height:1.1">${esc(head)}</h1>
<p style="margin:0 0 6px;font-size:18px;line-height:1.45">${who ? `Hola, ${esc(who)}. ` : ""}${esc(body)}</p>
<div style="margin:18px 0;padding:16px 18px;border-radius:18px;background:#f7d24f;font-size:18px;line-height:1.4"><b>${esc(e.title)}</b><br>${esc(when)}</div>
<a href="${link}" style="display:block;background:#0b5cff;color:#ffffff;text-decoration:none;text-align:center;font-weight:700;font-size:20px;padding:16px 20px;border-radius:99px">Entrar por Zoom</a>
<p style="margin:22px 0 0;font-size:16px;line-height:1.4;color:#5f6473">Te escribimos porque te has apuntado en eventos.paumartifelip.com. <a href="${esc(off)}" style="color:#5f6473">No quiero más avisos</a></p>
</div></body></html>`;
  const text = `${head}\n\n${who ? `Hola, ${who}. ` : ""}${body}\n\n${e.title}\n${when}\n\nEntrar por Zoom: ${link}\n\nNo quiero más avisos: ${off}`;
  return {
    from: process.env.RESEND_FROM?.trim() || "Pau Martí <onboarding@resend.dev>",
    to: [p.email], subject: `${head}: ${e.title}`, html, text,
    headers: { "List-Unsubscribe": `<${off}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
  };
}

/** Lo que Pau ve en «Mi clase» si algo falla: el último fallo, y cuántos correos lleva gastados (Resend lo dice en cada respuesta). */
async function apuntarFallo(id: string, text: string) {
  await db.prepare("INSERT INTO app_meta (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value").run(`eventos_${id}_fallo`, `${text}|${new Date().toISOString()}`);
}

/** Manda un grupo. Devuelve los ids que NO han salido. Si Resend rechaza el grupo por una dirección mala, lo parte hasta dejarla sola. */
async function mandar(e: Evento, people: Persona[], aviso: string): Promise<{ bad: string[]; drop: string[] }> {
  const key = `${e.id}-${e.start}-${aviso}-${people[0].id}-${people.length}`;
  for (let i = 0; i < 3; i++) {
    if (i) await new Promise((r) => setTimeout(r, 1200 * i));
    try {
      const res = await fetch("https://api.resend.com/emails/batch", {
        method: "POST",
        // La misma llave en cada intento: si el primero sí llegó y se cortó la respuesta, Resend no lo manda dos veces
        headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY!.trim()}`, "Content-Type": "application/json", "Idempotency-Key": key },
        body: JSON.stringify(people.map((p) => correo(e, p, aviso))),
        signal: AbortSignal.timeout(15_000),
      });
      if (res.ok) return { bad: [], drop: [] };
      const why = ((await res.json().catch(() => ({}))) as { name?: string }).name ?? "";
      if (res.status === 400 || res.status === 422) {
        if (people.length === 1) return { bad: [], drop: [people[0].id] };
        const half = Math.ceil(people.length / 2);
        const [a, b] = [await mandar(e, people.slice(0, half), aviso), await mandar(e, people.slice(half), aviso)];
        return { bad: [...a.bad, ...b.bad], drop: [...a.drop, ...b.drop] };
      }
      await apuntarFallo(e.id, /quota/.test(why) ? "tope" : `error ${res.status}`);
      if (/quota/.test(why) || res.status === 401 || res.status === 403) break;
    } catch {
      await apuntarFallo(e.id, "sin respuesta");
    }
  }
  return { bad: people.map((p) => p.id), drop: [] };
}

const marca = (e: Evento, aviso: string) => `${aviso}@${e.start}`;

async function enviar(e: Evento, people: Persona[], aviso: string) {
  const { bad, drop } = await mandar(e, people, aviso);
  const out = new Set(bad);
  for (const p of people) if (out.has(p.id)) await db.prepare("DELETE FROM evento_avisos WHERE evento = ? AND aviso = ? AND email = ?").run(e.id, marca(e, aviso), p.email);
  // Dirección que no existe: no se insiste
  for (const id of drop) await db.prepare("UPDATE evento_apuntados SET avisos = 0 WHERE id = ?").run(id);
  return people.length - bad.length - drop.length;
}

/** Los avisos que tocan ahora mismo. Lo llama el despertador cada minuto; si no toca ninguno, no hace nada. */
export async function avisar(now = Date.now()): Promise<number> {
  if (!process.env.RESEND_API_KEY?.trim()) return 0;
  const e = await evento();
  if (!e) return 0;
  let sent = 0;
  for (const [min] of AVISOS) {
    const at = e.start - min * 60e3;
    if (now < at || now >= at + GRACE) continue;
    const aviso = String(min);
    const limit = new Date(at).toISOString().slice(0, 19).replace("T", " ");
    for (;;) {
      // Solo a quien ya estaba apuntado a esa hora: quien llega después recibe el siguiente
      const people = (await db
        .prepare(
          `WITH p AS (SELECT DISTINCT ON (lower(a.email)) ${ROW} FROM evento_apuntados a WHERE a.evento = ? AND a.email IS NOT NULL AND a.avisos = 1 AND a.at <= ?
             AND NOT EXISTS (SELECT 1 FROM evento_avisos v WHERE v.evento = a.evento AND v.aviso = ? AND v.email = lower(a.email)) ORDER BY lower(a.email), a.at LIMIT ${BATCH}),
           n AS (INSERT INTO evento_avisos (evento, aviso, email) SELECT ?, ?, p.email FROM p ON CONFLICT DO NOTHING RETURNING email)
           SELECT p.* FROM p JOIN n ON n.email = p.email`,
        )
        .all(e.id, limit, marca(e, aviso), e.id, marca(e, aviso))) as Persona[];
      if (!people.length) break;
      const ok = await enviar(e, people, aviso);
      sent += ok;
      if (!ok) break; // algo va mal (tope, sin conexión): se intenta otra vez en el próximo minuto
    }
  }
  return sent;
}

/** El correo de «plaza reservada», una sola vez por persona y clase. */
export async function confirmar(device: string): Promise<void> {
  if (!process.env.RESEND_API_KEY?.trim()) return;
  const e = await evento();
  if (!e || Date.now() >= e.start) return;
  const p = (await db.prepare(`SELECT ${ROW} FROM evento_apuntados a WHERE a.evento = ? AND a.device = ? AND a.email IS NOT NULL AND a.avisos = 1`).get(e.id, device)) as Persona | undefined;
  if (!p) return;
  const mine = await db.prepare("INSERT INTO evento_avisos (evento, aviso, email) VALUES (?, ?, ?) ON CONFLICT DO NOTHING").run(e.id, marca(e, RESERVA), p.email);
  if (mine.changes) await enviar(e, [p], RESERVA);
}

/** «No quiero más avisos»: para ese correo y esa clase. */
export async function baja(id: string): Promise<void> {
  await db.prepare("UPDATE evento_apuntados a SET avisos = 0 FROM evento_apuntados b WHERE b.id = ? AND a.evento = b.evento AND lower(a.email) = lower(b.email)").run(id);
}
