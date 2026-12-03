"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import Modal from "@/components/Modal";
import type { EventRow } from "@/lib/social";
import EventForm from "./EventForm";

type Occ = { ev: EventRow; start: Date; end: Date };

const DAYS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
const sameDay = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const hm = (d: Date) => d.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });

/** Todas las apariciones de los eventos entre `from` y `to` (las semanales se repiten). */
function occurrences(events: EventRow[], from: Date, to: Date): Occ[] {
  const out: Occ[] = [];
  const WEEK = 7 * 864e5;
  for (const ev of events) {
    const first = new Date(ev.starts_at);
    const dur = ev.duration_min * 60e3;
    if (ev.recurrence === "weekly") {
      let t = first.getTime();
      if (t < from.getTime() - dur) t += Math.ceil((from.getTime() - dur - t) / WEEK) * WEEK;
      for (; t < to.getTime(); t += WEEK) {
        // Respetamos la hora local aunque cambie el horario de verano.
        const s = new Date(t);
        s.setHours(first.getHours(), first.getMinutes(), 0, 0);
        out.push({ ev, start: s, end: new Date(s.getTime() + dur) });
      }
    } else if (first.getTime() + dur >= from.getTime() && first < to) {
      out.push({ ev, start: first, end: new Date(first.getTime() + dur) });
    }
  }
  return out.sort((a, b) => a.start.getTime() - b.start.getTime());
}

function gcalUrl(o: Occ, text: string) {
  const f = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const q = new URLSearchParams({
    action: "TEMPLATE",
    text: o.ev.title,
    dates: `${f(o.start)}/${f(o.end)}`,
    details: [text, o.ev.link].filter(Boolean).join("\n\n"),
  });
  if (o.ev.recurrence === "weekly") q.set("recur", "RRULE:FREQ=WEEKLY");
  return `https://calendar.google.com/calendar/render?${q}`;
}

function downloadIcs(o: Occ, text: string) {
  const f = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const esc = (s: string) => s.replace(/[\\,;]/g, (m) => "\\" + m).replace(/\n/g, "\\n");
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//IA para Vivir Mejor//ES",
    "BEGIN:VEVENT",
    `UID:${o.ev.id}@iaparavivirmejor`,
    `DTSTAMP:${f(new Date())}`,
    `DTSTART:${f(o.start)}`,
    `DTEND:${f(o.end)}`,
    `SUMMARY:${esc(o.ev.title)}`,
    `DESCRIPTION:${esc([text, o.ev.link].filter(Boolean).join("\n\n"))}`,
    o.ev.link ? `URL:${o.ev.link}` : "",
    o.ev.recurrence === "weekly" ? "RRULE:FREQ=WEEKLY" : "",
    "END:VEVENT",
    "END:VCALENDAR",
  ].filter(Boolean);
  const url = URL.createObjectURL(new Blob([lines.join("\r\n")], { type: "text/calendar" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: `${o.ev.title.slice(0, 40)}.ics` });
  a.click();
  URL.revokeObjectURL(url);
}

const subscribe = () => () => {};

export default function CalendarView({ events, isAdmin }: { events: EventRow[]; isAdmin: boolean }) {
  // La hora local solo se conoce en el navegador: en el servidor no pintamos fechas.
  const ready = useSyncExternalStore(subscribe, () => true, () => false);
  const [offset, setOffset] = useState(0);
  const [open, setOpen] = useState<Occ | null>(null);
  const [editing, setEditing] = useState<{ event?: EventRow; day?: Date } | null>(null);

  const today = useMemo(() => new Date(), []);
  const month = new Date(today.getFullYear(), today.getMonth() + offset, 1);
  const gridStart = new Date(month);
  gridStart.setDate(1 - ((month.getDay() + 6) % 7));
  const cells = Array.from({ length: 42 }, (_, i) => new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + i));
  const gridEnd = new Date(cells[41].getFullYear(), cells[41].getMonth(), cells[41].getDate() + 1);
  const occ = occurrences(events, gridStart, gridEnd);
  const upcoming = occurrences(events, today, new Date(today.getTime() + 60 * 864e5)).slice(0, 6);
  const monthName = month.toLocaleDateString("es-ES", { month: "long" });
  const title = `${cap(monthName)} ${month.getFullYear()}`;
  const tz = ready ? Intl.DateTimeFormat().resolvedOptions().timeZone : "";

  if (!ready) return <div className="h-[600px] rounded-2xl border border-line bg-white" />;

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
      <div className="rounded-2xl border border-line bg-white p-5">
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <button onClick={() => setOffset((o) => o - 1)} className="grid h-9 w-9 place-items-center rounded-full text-xl hover:bg-page" aria-label="Mes anterior">
            ‹
          </button>
          <h2 className="min-w-[180px] text-center text-xl font-bold">{title}</h2>
          <button onClick={() => setOffset((o) => o + 1)} className="grid h-9 w-9 place-items-center rounded-full text-xl hover:bg-page" aria-label="Mes siguiente">
            ›
          </button>
          {offset !== 0 && (
            <button onClick={() => setOffset(0)} className="rounded-full border border-line px-3 py-1.5 text-sm hover:bg-page">
              Hoy
            </button>
          )}
          <span className="ml-auto text-xs text-mute">Horas en tu zona: {tz}</span>
          {isAdmin && (
            <button onClick={() => setEditing({})} className="rounded-full bg-ink text-white px-4 py-2 text-sm font-semibold hover:bg-ink/85">
              + Evento
            </button>
          )}
        </div>
        <div className="grid grid-cols-7 border-l border-t border-line text-sm">
          {DAYS.map((d) => (
            <div key={d} className="border-b border-r border-line bg-page py-2 text-center text-xs font-bold uppercase text-mute">
              {d}
            </div>
          ))}
          {cells.map((d) => {
            const inMonth = d.getMonth() === month.getMonth();
            const list = occ.filter((o) => sameDay(o.start, d));
            return (
              <div
                key={d.toISOString()}
                onDoubleClick={() => isAdmin && setEditing({ day: new Date(d) })}
                className={`group min-h-[96px] border-b border-r border-line p-1.5 ${inMonth ? "" : "bg-[#fafafc] text-mute"}`}
              >
                <div className="flex items-center justify-between">
                  <span className={`grid h-7 w-7 place-items-center rounded-full text-[13px] ${sameDay(d, today) ? "bg-[#202124] font-bold text-white" : ""}`}>
                    {d.getDate()}
                  </span>
                  {isAdmin && (
                    <button
                      onClick={() => setEditing({ day: new Date(d) })}
                      className="hidden h-6 w-6 rounded-full text-mute hover:bg-page hover:text-ink group-hover:block"
                      aria-label="Añadir evento este día"
                    >
                      +
                    </button>
                  )}
                </div>
                <div className="mt-1 space-y-1">
                  {list.map((o) => (
                    <button
                      key={o.ev.id + o.start.getTime()}
                      onClick={() => setOpen(o)}
                      className={`block w-full truncate rounded-md px-1.5 py-1 text-left text-[12px] font-medium ${
                        o.end < today ? "bg-[#efeff3] text-mute" : "bg-[#e3eefe] text-[#1d5fc7] hover:bg-[#d4e4fd]"
                      }`}
                    >
                      {hm(o.start)} {o.ev.title}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <aside className="h-fit rounded-2xl border border-line bg-white p-5">
        <h3 className="mb-3 font-bold">Próximos eventos</h3>
        {upcoming.length === 0 ? (
          <p className="text-sm text-mute">No hay eventos programados.</p>
        ) : (
          <ul className="space-y-3">
            {upcoming.map((o) => (
              <li key={o.ev.id + o.start.getTime()}>
                <button onClick={() => setOpen(o)} className="flex w-full gap-3 rounded-lg p-1 text-left hover:bg-page">
                  <div className="w-12 shrink-0 rounded-lg border border-line text-center">
                    <div className="rounded-t-lg bg-badge text-[10px] font-bold uppercase text-white">
                      {o.start.toLocaleDateString("es-ES", { month: "short" })}
                    </div>
                    <div className="py-0.5 text-lg font-bold">{o.start.getDate()}</div>
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-[15px] font-bold">{o.ev.title}</div>
                    <div className="text-[13px] capitalize text-mute">
                      {o.start.toLocaleDateString("es-ES", { weekday: "long" })} · {hm(o.start)}
                    </div>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        )}
      </aside>

      {open && (
        <EventDetail
          o={open}
          isAdmin={isAdmin}
          onClose={() => setOpen(null)}
          onEdit={() => {
            setEditing({ event: open.ev });
            setOpen(null);
          }}
        />
      )}
      {editing && <EventForm event={editing.event} day={editing.day} onClose={() => setEditing(null)} />}
    </div>
  );
}

function EventDetail({ o, isAdmin, onClose, onEdit }: { o: Occ; isAdmin: boolean; onClose: () => void; onEdit: () => void }) {
  const text = useMemo(() => {
    const d = document.createElement("div");
    d.innerHTML = o.ev.description;
    return d.innerText.trim();
  }, [o.ev.description]);
  const [live] = useState(() => {
    const now = Date.now();
    return now >= o.start.getTime() - 15 * 60e3 && now <= o.end.getTime();
  });
  return (
    <Modal title={o.ev.title} onClose={onClose}>
      {o.ev.cover && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={o.ev.cover} alt="" className="-mt-1 mb-4 aspect-[16/9] w-full rounded-lg object-cover" />
      )}
      <div className="space-y-1 text-[15px]">
        <div>📅 {cap(o.start.toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long", year: "numeric" }))}</div>
        <div>
          🕒 {hm(o.start)} – {hm(o.end)}
          {o.ev.recurrence === "weekly" && <span className="ml-2 text-mute">· cada semana</span>}
        </div>
      </div>
      {o.ev.description && <div className="prose-lesson mt-4" dangerouslySetInnerHTML={{ __html: o.ev.description }} />}
      <div className="mt-6 flex flex-wrap gap-2">
        {o.ev.link && (
          <a
            href={o.ev.link}
            target="_blank"
            rel="noopener noreferrer"
            className={`rounded-full px-4 py-2.5 text-[15px] font-semibold ${live ? "bg-[#22c55e] text-white" : "bg-ink text-white"}`}
          >
            {live ? "🔴 Entrar ahora" : "Enlace del evento"}
          </a>
        )}
        <a href={gcalUrl(o, text)} target="_blank" rel="noopener noreferrer" className="rounded-full border border-line px-4 py-2.5 text-[15px] hover:bg-page">
          Añadir a Google Calendar
        </a>
        <button onClick={() => downloadIcs(o, text)} className="rounded-full border border-line px-4 py-2.5 text-[15px] hover:bg-page">
          Descargar .ics
        </button>
        {isAdmin && (
          <button onClick={onEdit} className="ml-auto rounded-lg px-4 py-2.5 text-[15px] text-mute hover:bg-page hover:text-ink">
            ✎ Editar
          </button>
        )}
      </div>
    </Modal>
  );
}
