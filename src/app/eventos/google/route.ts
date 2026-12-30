import { contar, evento, EVENTOS_URL } from "@/lib/eventos/datos";

const utc = (t: number) => new Date(t).toISOString().replace(/[-:]|\.\d{3}/g, "");

/** Abre Google Calendar con la cita rellena. Google no deja elegir los avisos desde un enlace: usa los que tenga cada uno. */
export async function GET() {
  const e = await evento();
  if (!e) return new Response("No encontrado", { status: 404 });
  await contar(e.id, "google");
  const link = `${EVENTOS_URL}/entrar`;
  const q = new URLSearchParams({ action: "TEMPLATE", text: e.title, dates: `${utc(e.start)}/${utc(e.end)}`, details: `${e.lead}\n\nEntra aquí a la hora: ${link}`, location: link });
  return new Response(null, { status: 302, headers: { Location: `https://calendar.google.com/calendar/render?${q}`, "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } });
}
