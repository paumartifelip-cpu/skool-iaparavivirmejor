import { contar, evento, EVENTOS_URL } from "@/lib/eventos/datos";

const utc = (t: number) => new Date(t).toISOString().replace(/[-:]|\.\d{3}/g, "");
const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/\r?\n/g, "\\n").replace(/([,;])/g, "\\$1");
/** Las líneas de un .ics no pueden pasar de 75 bytes: se parten y siguen con un espacio. */
function fold(line: string) {
  const out: string[] = [];
  let cur = "";
  for (const ch of line) {
    if (Buffer.byteLength(cur + ch) > 73) { out.push(cur); cur = ` ${ch}`; } else cur += ch;
  }
  return [...out, cur].join("\r\n");
}

/** La cita para iPhone, Mac y Outlook, con sus avisos: un día, 3 horas, 1 hora y 10 minutos antes. */
export async function GET() {
  const e = await evento();
  if (!e) return new Response("No encontrado", { status: 404 });
  await contar(e.id, "calendario");
  const link = `${EVENTOS_URL}/entrar`;
  const alarm = (trigger: string, text: string) => ["BEGIN:VALARM", "ACTION:DISPLAY", `TRIGGER:${trigger}`, `DESCRIPTION:${esc(text)}`, "END:VALARM"];
  const body = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Pau Marti//Eventos//ES", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
    "BEGIN:VEVENT", `UID:${e.id}@eventos.paumartifelip.com`, `DTSTAMP:${utc(Date.now())}`, `DTSTART:${utc(e.start)}`, `DTEND:${utc(e.end)}`,
    `SUMMARY:${esc(e.title)}`, `DESCRIPTION:${esc(`${e.lead}\n\nEntra aquí a la hora: ${link}`)}`, `LOCATION:${link}`, `URL:${link}`,
    ...alarm("-P1D", `Mañana: ${e.title}`), ...alarm("-PT3H", `En 3 horas: ${e.title}`), ...alarm("-PT1H", `En 1 hora: ${e.title}`), ...alarm("-PT10M", `En 10 minutos: ${e.title}`),
    "END:VEVENT", "END:VCALENDAR", "",
  ].map(fold).join("\r\n");
  return new Response(body, { headers: { "Content-Type": "text/calendar; charset=utf-8; method=PUBLISH", "Content-Disposition": 'inline; filename="clase.ics"', "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } });
}
