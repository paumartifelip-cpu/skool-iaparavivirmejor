"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { sounds } from "@/lib/core/fx";
import Modal from "@/components/ui/Modal";
import type { EventRow } from "@/lib/community/social";
import EventForm from "./EventForm";
import MondayClassButton from "./MondayClassButton";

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

/** Cuenta atrás corta: «2 d 4 h», «3 h 12 min», «8 min». */
function until(ms: number) {
  const m = Math.max(0, Math.round(ms / 60e3));
  const d = Math.floor(m / 1440);
  const h = Math.floor((m % 1440) / 60);
  if (d > 0) return `${d} d ${h} h`;
  if (h > 0) return `${h} h ${m % 60} min`;
  return `${m} min`;
}

export default function CalendarView({ events, isAdmin, mondayClass }: { events: EventRow[]; isAdmin: boolean; mondayClass?: string }) {
  // La hora local solo se conoce en el navegador: en el servidor no pintamos fechas.
  const ready = useSyncExternalStore(subscribe, () => true, () => false);
  const [offset, setOffset] = useState(0);
  const [open, setOpen] = useState<Occ | null>(null);
  const [editing, setEditing] = useState<{ event?: EventRow; day?: Date } | null>(null);
  const [focusKey, setFocusKey] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);

  const today = useMemo(() => new Date(), []);
  const month = new Date(today.getFullYear(), today.getMonth() + offset, 1);
  const gridStart = new Date(month);
  gridStart.setDate(1 - ((month.getDay() + 6) % 7));
  const cells = Array.from({ length: 42 }, (_, i) => new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + i));
  const gridEnd = new Date(cells[41].getFullYear(), cells[41].getMonth(), cells[41].getDate() + 1);
  const occ = occurrences(events, gridStart, gridEnd);
  const upcoming = occurrences(events, today, new Date(today.getTime() + 60 * 864e5))
    .filter((o) => o.end.getTime() > now)
    .slice(0, 8);
  const keyOf = (o: Occ) => o.ev.id + o.start.getTime();
  const focus = upcoming.find((o) => keyOf(o) === focusKey) ?? upcoming[0];
  const monthName = month.toLocaleDateString("es-ES", { month: "long" });
  const title = `${cap(monthName)} ${month.getFullYear()}`;
  const tz = ready ? Intl.DateTimeFormat().resolvedOptions().timeZone : "";

  if (!ready) return <div className="h-[600px] rounded-[32px] bg-black/[.03]" />;

  function hover(o: Occ) {
    if (focus && keyOf(o) === keyOf(focus)) return;
    setFocusKey(keyOf(o));
    sounds.pop();
  }

  return (
    <div className="game-light space-y-9">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[13px] font-semibold uppercase tracking-[.22em] text-[#0a84ff]">Calendario</p>
          <h1 className="mt-1 text-[36px] font-bold tracking-[-0.03em] sm:text-[44px]">Clases y directos</h1>
        </div>
        {isAdmin && (
          <div className="flex flex-wrap gap-2">
            {mondayClass && <MondayClassButton startsAt={mondayClass} currentLink={events.find((e) => e.starts_at === mondayClass)?.link ?? null} />}
            <button onClick={() => setEditing({})} className="rounded-full bg-ink px-5 py-2.5 text-[15px] font-semibold text-white hover:opacity-90">
              + Evento
            </button>
          </div>
        )}
      </div>

      {/* El próximo evento, a lo grande */}
      {focus ? (
        <Hero o={focus} now={now} onOpen={() => setOpen(focus)} />
      ) : (
        <section className="rounded-[32px] bg-white p-12 text-center shadow-[0_1px_3px_rgba(0,0,0,.06)] ring-1 ring-black/5">
          <p className="text-[54px]">📅</p>
          <p className="mt-2 text-[22px] font-bold">No hay eventos programados</p>
          <p className="mt-1 text-mute">Cuando haya una clase o un directo, aparecerá aquí.</p>
        </section>
      )}

      {/* Próximos: fila de portadas */}
      {upcoming.length > 1 && (
        <section>
          <h2 className="text-[22px] font-bold tracking-[-0.01em]">Próximamente</h2>
          <div className="-mx-5 mt-4 overflow-x-auto px-5 pb-6 pt-3 [scrollbar-width:none]">
            <div className="flex w-max gap-5">
              {upcoming.map((o) => {
                const on = focus && keyOf(o) === keyOf(focus);
                const live = now >= o.start.getTime() - 15 * 60e3 && now <= o.end.getTime();
                return (
                  <button
                    key={keyOf(o)}
                    onMouseEnter={() => hover(o)}
                    onFocus={() => hover(o)}
                    onClick={() => setOpen(o)}
                    data-on={on}
                    className="game-tile relative h-[190px] w-[300px] shrink-0 overflow-hidden rounded-[20px] text-left text-white shadow-[0_10px_30px_-12px_rgba(0,0,0,.35)]"
                  >
                    {o.ev.cover ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={o.ev.cover} alt="" className="absolute inset-0 h-full w-full object-cover" />
                    ) : (
                      <span className="absolute inset-0 bg-[linear-gradient(150deg,#0a84ff,#5e2bff)]" />
                    )}
                    <span className="absolute inset-0 bg-[linear-gradient(180deg,rgba(0,0,0,.1)_30%,rgba(0,0,0,.85))]" />
                    <DateChip d={o.start} className="absolute left-3 top-3" />
                    {live && <span className="absolute right-3 top-3 rounded-full bg-[#ff3b30] px-2.5 py-1 text-[12px] font-bold text-white">● EN DIRECTO</span>}
                    <span className="absolute inset-x-0 bottom-0 p-4">
                      <b className="block truncate text-[17px]">{o.ev.title}</b>
                      <span className="text-[13px] capitalize text-white/75">
                        {o.start.toLocaleDateString("es-ES", { weekday: "long" })} · {hm(o.start)}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* El mes */}
      <section className="rounded-[28px] bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,.06)] ring-1 ring-black/5 sm:p-6">
        <div className="mb-5 flex flex-wrap items-center gap-3">
          <button onClick={() => (sounds.pop(), setOffset((o) => o - 1))} className="grid h-10 w-10 place-items-center rounded-full bg-black/[.05] text-xl hover:bg-black/10" aria-label="Mes anterior">
            ‹
          </button>
          <h2 className="min-w-[190px] text-center text-[22px] font-bold">{title}</h2>
          <button onClick={() => (sounds.pop(), setOffset((o) => o + 1))} className="grid h-10 w-10 place-items-center rounded-full bg-black/[.05] text-xl hover:bg-black/10" aria-label="Mes siguiente">
            ›
          </button>
          {offset !== 0 && (
            <button onClick={() => setOffset(0)} className="rounded-full bg-black/[.05] px-4 py-1.5 text-[14px] font-medium hover:bg-black/10">
              Hoy
            </button>
          )}
          <span className="ml-auto text-[12px] text-mute">Horas en tu zona: {tz}</span>
        </div>
        <div className="grid grid-cols-7 gap-1.5 text-sm">
          {DAYS.map((d) => (
            <div key={d} className="pb-1 text-center text-[12px] font-bold uppercase tracking-wider text-mute">
              {d}
            </div>
          ))}
          {cells.map((d) => {
            const inMonth = d.getMonth() === month.getMonth();
            const isToday = sameDay(d, today);
            const list = occ.filter((o) => sameDay(o.start, d));
            return (
              <div
                key={d.toISOString()}
                onDoubleClick={() => isAdmin && setEditing({ day: new Date(d) })}
                className={`group min-h-[96px] rounded-2xl p-1.5 transition ${
                  isToday ? "bg-[#0a84ff]/[.06] ring-2 ring-[#0a84ff]" : inMonth ? "bg-black/[.025] hover:bg-black/[.05]" : "opacity-40"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`grid h-7 w-7 place-items-center rounded-full text-[13px] font-semibold ${isToday ? "bg-[#0a84ff] text-white" : "text-ink/80"}`}
                  >
                    {d.getDate()}
                  </span>
                  {isAdmin && (
                    <button
                      onClick={() => setEditing({ day: new Date(d) })}
                      className="hidden h-6 w-6 rounded-full text-mute hover:bg-black/10 hover:text-ink group-hover:block"
                      aria-label="Añadir evento este día"
                    >
                      +
                    </button>
                  )}
                </div>
                <div className="mt-1 space-y-1">
                  {list.map((o) => (
                    <button
                      key={keyOf(o)}
                      onClick={() => setOpen(o)}
                      className={`block w-full truncate rounded-lg px-1.5 py-1 text-left text-[12px] font-semibold transition ${
                        o.end < today ? "bg-black/[.04] text-mute" : "bg-[#0a84ff]/12 text-[#0060c7] hover:bg-[#0a84ff]/20"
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
      </section>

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

function DateChip({ d, className = "" }: { d: Date; className?: string }) {
  return (
    <span className={`w-14 overflow-hidden rounded-xl text-center shadow-[0_8px_20px_rgba(0,0,0,.35)] ${className}`} style={{ background: "#fff", color: "#070a17" }}>
      <span className="block bg-[#ff3b30] py-0.5 text-[10px] font-bold uppercase text-white">{d.toLocaleDateString("es-ES", { month: "short" })}</span>
      <span className="block py-0.5 text-[22px] font-bold leading-tight">{d.getDate()}</span>
    </span>
  );
}

/** El evento elegido a lo grande, con su cuenta atrás. */
function Hero({ o, now, onOpen }: { o: Occ; now: number; onOpen: () => void }) {
  const live = now >= o.start.getTime() - 15 * 60e3 && now <= o.end.getTime();
  const k = o.ev.id + o.start.getTime();
  return (
    <section className="relative min-h-[400px] overflow-hidden rounded-[32px] bg-white shadow-[0_20px_60px_-30px_rgba(0,40,120,.35)] ring-1 ring-black/5">
      {o.ev.cover ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img key={k} src={o.ev.cover} alt="" className="album-bg absolute inset-0 h-full w-full scale-110 object-cover" style={{ filter: "blur(40px) saturate(1.4)" }} />
      ) : (
        <span className="absolute inset-0 bg-[radial-gradient(circle_at_75%_35%,#cfe3ff,#eef4ff_55%,#ffffff)]" />
      )}
      <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(255,255,255,.96)_0%,rgba(255,255,255,.82)_50%,rgba(255,255,255,.45)_100%)]" />
      <div className="relative grid min-h-[400px] items-center gap-8 p-8 sm:p-12 lg:grid-cols-[1fr_minmax(0,460px)]">
        <div key={k} className="cr-rise min-w-0">
          {live ? (
            <p className="inline-flex items-center gap-2 rounded-full bg-[#ff3b30] px-3 py-1 text-[13px] font-bold uppercase tracking-[.15em] text-white">
              <span className="h-2 w-2 animate-pulse rounded-full bg-white" /> En directo ahora
            </p>
          ) : (
            <p className="text-[13px] font-semibold uppercase tracking-[.22em] text-[#0a84ff]">Empieza en {until(o.start.getTime() - now)}</p>
          )}
          <h2 className="mt-3 text-[36px] font-bold leading-[1.04] tracking-[-0.035em] sm:text-[48px]">{o.ev.title}</h2>
          <p className="mt-3 text-[18px] text-ink/70">
            {cap(o.start.toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" }))} · {hm(o.start)} – {hm(o.end)}
            {o.ev.recurrence === "weekly" && <span className="text-mute"> · cada semana</span>}
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            {live && o.ev.link ? (
              <a href={o.ev.link} target="_blank" rel="noopener noreferrer" className="rounded-full bg-[#34c759] px-7 py-3 text-[17px] font-bold text-white transition hover:scale-[1.03]">
                🔴 Entrar ahora
              </a>
            ) : (
              <button onClick={onOpen} className="rounded-full bg-ink text-white px-7 py-3 text-[17px] font-semibold transition hover:scale-[1.03]">
                Ver detalles ›
              </button>
            )}
            <a
              href={gcalUrl(o, "")}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-full bg-white/80 px-6 py-3 text-[16px] font-semibold ring-1 ring-black/10 hover:bg-white"
            >
              📅 Añadir a mi calendario
            </a>
          </div>
        </div>
        {o.ev.cover && (
          <div key={`i${k}`} className="cr-rise hidden overflow-hidden rounded-[24px] shadow-[0_30px_70px_-25px_rgba(0,40,120,.45)] ring-1 ring-black/5 lg:block">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={o.ev.cover} alt="" className="aspect-[16/9] w-full object-cover" />
          </div>
        )}
      </div>
    </section>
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
