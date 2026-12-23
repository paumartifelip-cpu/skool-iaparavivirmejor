"use client";

import Bola from "@/components/ui/Bola";
import { Plegable } from "@/components/game/Movil";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { sounds } from "@/lib/core/fx";
import Modal from "@/components/ui/Modal";
import type { EventRow } from "@/lib/community/social";
import { firstWeek, weeklyStart, type ClassPreview } from "@/lib/community/next-class";
import dynamic from "next/dynamic";
import MondayClassButton from "./MondayClassButton";
import Cover from "@/components/ui/Cover";
import ShareLive from "./ShareLive";

type Occ = { ev: EventRow; start: Date; end: Date };

const DAYS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
const sameDay = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const hm = (d: Date) => d.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });

/** Todas las apariciones de los eventos entre `from` y `to` (las semanales se repiten). */
function occurrences(events: EventRow[], from: Date, to: Date): Occ[] {
  const out: Occ[] = [];
  for (const ev of events) {
    const first = new Date(ev.starts_at);
    const dur = ev.duration_min * 60e3;
    if (ev.recurrence === "weekly") {
      // Siempre a la misma hora de España, aunque aquí o allí cambie el horario de verano
      for (let k = firstWeek(first.getTime(), dur, from.getTime()); ; k++) {
        const s = new Date(weeklyStart(first.getTime(), k));
        if (Number.isNaN(s.getTime()) || s >= to) break;
        if (s.getTime() + dur < from.getTime()) continue;
        out.push({ ev, start: s, end: new Date(s.getTime() + dur) });
      }
    } else if (first.getTime() + dur >= from.getTime() && first < to) {
      out.push({ ev, start: first, end: new Date(first.getTime() + dur) });
    }
  }
  return out.sort((a, b) => a.start.getTime() - b.start.getTime());
}

/** «20261221T190000» en hora de España. */
const spain = (d: Date) => new Date(d.getTime() + madridOffset(d)).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z/, "");
function madridOffset(d: Date) {
  const p = new Intl.DateTimeFormat("en-US", { timeZone: "Europe/Madrid", hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric" }).formatToParts(d);
  const n = (k: string) => Number(p.find((x) => x.type === k)?.value);
  return Date.UTC(n("year"), n("month") - 1, n("day"), n("hour"), n("minute")) - Math.floor(d.getTime() / 6e4) * 6e4;
}
const MADRID = [
  "BEGIN:VTIMEZONE", "TZID:Europe/Madrid",
  "BEGIN:DAYLIGHT", "TZOFFSETFROM:+0100", "TZOFFSETTO:+0200", "TZNAME:CEST", "DTSTART:19700329T020000", "RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU", "END:DAYLIGHT",
  "BEGIN:STANDARD", "TZOFFSETFROM:+0200", "TZOFFSETTO:+0100", "TZNAME:CET", "DTSTART:19701025T030000", "RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU", "END:STANDARD",
  "END:VTIMEZONE",
];

function gcalUrl(o: Occ, text: string) {
  const weekly = o.ev.recurrence === "weekly";
  const f = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const q = new URLSearchParams({
    action: "TEMPLATE",
    text: o.ev.title,
    // Las semanales, en hora de España: si no, tras el cambio de hora se quedaban una hora movidas
    dates: weekly ? `${spain(o.start)}/${spain(o.end)}` : `${f(o.start)}/${f(o.end)}`,
    details: [text, o.ev.link].filter(Boolean).join("\n\n"),
  });
  if (weekly) {
    q.set("recur", "RRULE:FREQ=WEEKLY");
    q.set("ctz", "Europe/Madrid");
  }
  return `https://calendar.google.com/calendar/render?${q}`;
}

function downloadIcs(o: Occ, text: string) {
  const weekly = o.ev.recurrence === "weekly";
  const f = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const esc = (s: string) => s.replace(/[\\,;]/g, (m) => "\\" + m).replace(/\n/g, "\\n");
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//IA para Vivir Mejor//ES",
    ...(weekly ? MADRID : []),
    "BEGIN:VEVENT",
    `UID:${o.ev.id}@iaparavivirmejor`,
    `DTSTAMP:${f(new Date())}`,
    weekly ? `DTSTART;TZID=Europe/Madrid:${spain(o.start)}` : `DTSTART:${f(o.start)}`,
    weekly ? `DTEND;TZID=Europe/Madrid:${spain(o.end)}` : `DTEND:${f(o.end)}`,
    `SUMMARY:${esc(o.ev.title)}`,
    `DESCRIPTION:${esc([text, o.ev.link].filter(Boolean).join("\n\n"))}`,
    o.ev.link ? `URL:${o.ev.link}` : "",
    weekly ? "RRULE:FREQ=WEEKLY" : "",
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

// Solo lo abre el administrador
const EventForm = dynamic(() => import("./EventForm"));

export default function CalendarView({ events, isAdmin, mondayClass, preview, empty }: { events: EventRow[]; isAdmin: boolean; mondayClass?: string; preview?: ClassPreview | null; /** No hay ninguna clase próxima (lo sabe ya el servidor) */ empty?: boolean }) {
  // La hora local solo se conoce en el navegador: en el servidor no pintamos fechas.
  const ready = useSyncExternalStore(subscribe, () => true, () => false);
  const [offset, setOffset] = useState(0);
  const [open, setOpen] = useState<Occ | null>(null);
  const [editing, setEditing] = useState<{ event?: EventRow; day?: Date } | null>(null);
  const [focusKey, setFocusKey] = useState<string | null>(null);
  const [all, setAll] = useState(false); // móvil: todas las próximas clases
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

  if (!ready)
    return (
      <>
        {/* Mientras carga: en el móvil, la próxima clase ya calculada en el servidor con tu zona horaria (se ve al momento) */}
        {preview && <NextClassCard p={preview} />}
        {empty ? (
          <div className="game-light space-y-9 max-sm:space-y-4">
            <Titulo />
            <NoClasses />
          </div>
        ) : (
          <div className={`h-[600px] rounded-[32px] bg-black/[.03] ${preview ? "max-sm:hidden" : ""}`} />
        )}
      </>
    );

  function hover(o: Occ) {
    if (focus && keyOf(o) === keyOf(focus)) return;
    setFocusKey(keyOf(o));
    sounds.pop();
  }

  return (
    <div className="game-light space-y-9 max-sm:space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <Titulo />
        {isAdmin && (
          <div className="flex flex-wrap gap-2">
            {mondayClass && <MondayClassButton startsAt={mondayClass} currentLink={events.find((e) => e.starts_at === mondayClass)?.link ?? null} />}
            <button onClick={() => setEditing({})} className="rounded-full max-sm:min-h-12 bg-ink px-5 py-2.5 text-[15px] font-semibold text-white hover:opacity-90">
              + Evento
            </button>
          </div>
        )}
      </div>

      {/* El próximo evento, a lo grande */}
      {focus ? (
        <>
          {/* En el móvil, siempre la más cercana */}
          <NextClass o={upcoming[0]} now={now} isAdmin={isAdmin} onOpen={() => setOpen(upcoming[0])} />
          <div className="max-sm:hidden">
            <Hero o={focus} now={now} isAdmin={isAdmin} onOpen={() => setOpen(focus)} />
          </div>
        </>
      ) : (
        <NoClasses />
      )}

      {/* Próximos: fila de portadas */}
      {upcoming.length > 1 && (
        <section className="sm:hidden">
          <h2 className="text-[20px] font-bold">Después</h2>
          <ul className="mt-2 rounded-[22px] bg-white ring-1 ring-black/5">
            {upcoming.slice(1, all ? undefined : 3).map((o) => (
              <li key={keyOf(o)} className="border-b border-line last:border-b-0">
                <button type="button" onClick={() => setOpen(o)} className="flex min-h-[72px] w-full items-center gap-3 px-4 py-3 text-left">
                  <span className="min-w-0 flex-1">
                    <b className="block text-[16px] font-semibold leading-snug">
                      {cap(o.start.toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" }))}, {hm(o.start)}
                    </b>
                    <span className="block text-[14px] leading-snug text-mute">{o.ev.title}</span>
                  </span>
                  <span aria-hidden className="text-[26px] leading-none text-mute">
                    ›
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {!all && upcoming.length > 3 && (
            <button type="button" onClick={() => setAll(true)} className="mt-2 min-h-14 w-full rounded-full bg-white text-[17px] font-semibold ring-1 ring-line">
              Ver más clases
            </button>
          )}
        </section>
      )}
      {upcoming.length > 1 && (
        <section className="max-sm:hidden">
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
                    <Cover src={o.ev.cover} title={o.ev.title} size="none" className="!absolute inset-0 h-full w-full" />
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
      <div>
      <Plegable icon="🗓️" title="Ver el mes entero">
      <section className="rounded-[28px] bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,.06)] ring-1 ring-black/5 max-sm:p-2.5 sm:p-6">
        <div className="mb-5 flex flex-wrap items-center gap-3 max-sm:mb-3 max-sm:justify-between max-sm:gap-1">
          <button onClick={() => (sounds.pop(), setOffset((o) => o - 1))} className="grid h-10 w-10 max-sm:h-12 max-sm:w-12 place-items-center rounded-full bg-black/[.05] text-xl hover:bg-black/10" aria-label="Mes anterior">
            ‹
          </button>
          <h2 className="min-w-[190px] max-sm:min-w-0 max-sm:flex-1 max-sm:!text-[19px] text-center text-[22px] font-bold">{title}</h2>
          <button onClick={() => (sounds.pop(), setOffset((o) => o + 1))} className="grid h-10 w-10 max-sm:h-12 max-sm:w-12 place-items-center rounded-full bg-black/[.05] text-xl hover:bg-black/10" aria-label="Mes siguiente">
            ›
          </button>
          {offset !== 0 && (
            <button onClick={() => setOffset(0)} className="rounded-full bg-black/[.05] px-4 py-1.5 max-sm:min-h-12 text-[14px] font-medium hover:bg-black/10">
              Hoy
            </button>
          )}
          <span className="ml-auto text-[12px] text-mute max-sm:hidden">Horas en tu zona: {tz}</span>
        </div>
        <div className="grid grid-cols-7 gap-1.5 max-sm:gap-1 text-sm">
          {DAYS.map((d) => (
            <div key={d} className="pb-1 text-center text-[12px] font-bold uppercase tracking-wider text-mute max-sm:normal-case max-sm:tracking-normal">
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
                className={`group min-h-[96px] rounded-2xl p-1.5 max-sm:min-h-[48px] max-sm:rounded-xl max-sm:p-0.5 transition ${
                  isToday ? "bg-[#0a84ff]/[.06] ring-2 ring-[#0a84ff]" : inMonth ? "bg-black/[.025] hover:bg-black/[.05]" : "opacity-40"
                }`}
              >
                <div className="flex items-center justify-between max-sm:justify-center">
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
                <div className="mt-1 max-sm:mt-0 space-y-1">
                  {list.map((o) => (
                    <button
                      key={keyOf(o)}
                      onClick={() => setOpen(o)}
                      className={`block w-full truncate rounded-lg px-1.5 py-1 max-sm:min-h-12 max-sm:px-0 max-sm:text-center text-left text-[12px] font-semibold transition ${
                        o.end < today ? "bg-black/[.04] text-mute" : "bg-[#0a84ff]/12 text-[#0060c7] hover:bg-[#0a84ff]/20"
                      }`}
                    >
                      <span className="sm:hidden">Ver</span>
                      <span className="max-sm:hidden">
                        {hm(o.start)} {o.ev.title}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </section>
      </Plegable>
      </div>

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

function Titulo() {
  return (
    <div className="max-sm:hidden">
      <p className="text-[24px] font-medium leading-tight text-[#6b7080]">Calendario</p>
      <h1 className="text-[36px] font-extrabold leading-[1.08] tracking-[-0.025em] text-[#14161f] sm:text-[48px]">Clases y directos</h1>
    </div>
  );
}

function NoClasses() {
  return (
    <section className="rounded-[32px] bg-white p-12 max-sm:p-6 text-center shadow-[0_1px_3px_rgba(0,0,0,.06)] ring-1 ring-black/5">
      <Bola name="b-calendario" size={112} className="mx-auto max-sm:!h-20 max-sm:!w-20" />
      <p className="mt-2 text-[22px] font-bold">No hay próximos eventos</p>
      <p className="mt-1 text-mute">Cuando se programe la próxima clase o directo, aparecerá aquí. Abajo ves los que ya pasaron.</p>
    </section>
  );
}

/** La misma tarjeta que NextClass, pintada en el servidor antes de que cargue la página (los botones aún no hacen nada). */
function NextClassCard({ p }: { p: ClassPreview }) {
  const big = "flex min-h-14 w-full items-center justify-center rounded-full px-2 text-[18px] font-semibold";
  return (
    <div className="game-light space-y-9 max-sm:space-y-4 sm:hidden">
      <section className="rounded-[26px] bg-white p-5 text-center shadow-[0_1px_3px_rgba(0,0,0,.06)] ring-1 ring-black/5">
        <h1 className={`text-[18px] font-semibold ${p.live ? "text-[#d70015]" : "text-mute"}`}>{p.live ? "● En directo ahora" : "Próxima clase"}</h1>
        <p className="mt-2 text-[32px] font-bold leading-[1.1] tracking-[-0.03em]">{p.day}</p>
        <p className="mt-1 text-[52px] font-bold leading-none tracking-[-0.03em] text-[#0071e3]">{p.time}</p>
        <p className="mt-3 text-[17px] leading-snug">{p.title}</p>
        <div className="mt-4 space-y-2">
          <span className={`${big} ${p.live ? "bg-[#15803d]" : "bg-[#0071e3]"} text-white`}>{p.live ? "Entrar en la clase" : "Ver la clase"}</span>
          <span className={`${big} text-[#0060c7]`}>Apuntar en mi calendario</span>
        </div>
      </section>
    </div>
  );
}

/** Móvil: la próxima clase, con el día y la hora muy grandes y un solo botón principal. */
function NextClass({ o, now, isAdmin, onOpen }: { o: Occ; now: number; isAdmin: boolean; onOpen: () => void }) {
  const live = now >= o.start.getTime() - 15 * 60e3 && now <= o.end.getTime();
  const big = "flex min-h-14 w-full items-center justify-center rounded-full px-2 text-[18px] font-semibold";
  return (
    <section className="rounded-[26px] bg-white p-5 text-center shadow-[0_1px_3px_rgba(0,0,0,.06)] ring-1 ring-black/5 sm:hidden">
      <h1 className={`text-[18px] font-semibold ${live ? "text-[#d70015]" : "text-mute"}`}>{live ? "● En directo ahora" : "Próxima clase"}</h1>
      <p className="mt-2 text-[32px] font-bold leading-[1.1] tracking-[-0.03em]">{cap(o.start.toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" }))}</p>
      <p className="mt-1 text-[52px] font-bold leading-none tracking-[-0.03em] text-[#0071e3]">{hm(o.start)}</p>
      <p className="mt-3 text-[17px] leading-snug">{o.ev.title}</p>
      <div className="mt-4 space-y-2">
        {live && o.ev.link ? (
          <a href={o.ev.link} target="_blank" rel="noopener noreferrer" className={`${big} bg-[#15803d] text-white`}>
            Entrar en la clase
          </a>
        ) : (
          <button type="button" onClick={onOpen} className={`${big} bg-[#0071e3] text-white`}>
            Ver la clase
          </button>
        )}
        <a href={gcalUrl(o, "")} target="_blank" rel="noopener noreferrer" className={`${big} text-[#0060c7]`}>
          Apuntar en mi calendario
        </a>
        <ShareLive ev={o.ev} start={o.start.getTime()} isAdmin={isAdmin} className="w-full !min-h-14 !text-[18px]" />
      </div>
    </section>
  );
}

/** El evento elegido a lo grande, con su cuenta atrás. */
function Hero({ o, now, isAdmin, onOpen }: { o: Occ; now: number; isAdmin: boolean; onOpen: () => void }) {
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
                Unirme al directo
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
              Añadir a mi calendario
            </a>
            <ShareLive ev={o.ev} start={o.start.getTime()} isAdmin={isAdmin} className="!min-h-0 !px-6 !py-3" />
          </div>
        </div>
        <div key={`i${k}`} className="cr-rise hidden overflow-hidden rounded-[24px] shadow-[0_30px_70px_-25px_rgba(0,40,120,.45)] ring-1 ring-black/5 lg:block">
          <Cover src={o.ev.cover} title={o.ev.title} size="lg" className="aspect-[16/9] w-full" />
        </div>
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
  const [{ live, ended }] = useState(() => {
    const now = Date.now();
    const ended = now > o.end.getTime();
    return { live: !ended && now >= o.start.getTime() - 15 * 60e3, ended };
  });
  return (
    <Modal title={o.ev.title} onClose={onClose} pantalla>
      <div className="max-sm:flex max-sm:flex-col">
      <Cover src={o.ev.cover} title={o.ev.title} size="md" className="-mt-1 mb-4 max-sm:hidden aspect-[16/9] w-full rounded-lg" />
      <div className="space-y-1 text-[15px] max-sm:text-[18px] max-sm:font-semibold">
        <div><Bola name="calendario" size={20} className="-my-1 mr-1 align-middle" />{cap(o.start.toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long", year: "numeric" }))}</div>
        <div>
          {hm(o.start)} – {hm(o.end)}
          {o.ev.recurrence === "weekly" && <span className="ml-2 text-mute">· cada semana</span>}
        </div>
      </div>
      {o.ev.topic && (
        <div className="mt-4 rounded-2xl bg-page p-4 text-[16px] max-sm:text-[17px]">
          <b className="block">De qué vamos a hablar</b>
          <span className="whitespace-pre-line">{o.ev.topic}</span>
        </div>
      )}
      {o.ev.description && <div className="prose-lesson mt-4 max-sm:order-last" dangerouslySetInnerHTML={{ __html: o.ev.description }} />}
      <div className="mt-6 flex flex-wrap gap-2 max-sm:mt-4">
        {o.ev.link && (
          <a
            href={o.ev.link}
            target="_blank"
            rel="noopener noreferrer"
            className={`rounded-full px-4 py-2.5 text-[15px] max-sm:min-h-[50px] max-sm:w-full max-sm:py-3.5 max-sm:text-center font-semibold ${live ? "bg-[#22c55e] text-white" : "bg-ink text-white"}`}
          >
            {live ? "Unirme al directo" : ended ? "Enlace del evento" : "Unirme al directo"}
          </a>
        )}
        <a href={gcalUrl(o, text)} target="_blank" rel="noopener noreferrer" className="rounded-full border border-line px-4 py-2.5 max-sm:min-h-[50px] max-sm:w-full max-sm:py-3.5 max-sm:text-center text-[15px] hover:bg-page">
          Añadir a Google Calendar
        </a>
        {!ended && <ShareLive ev={o.ev} start={o.start.getTime()} isAdmin={isAdmin} className="max-sm:w-full !text-[15px] max-sm:!text-[16px]" />}
        <button onClick={() => downloadIcs(o, text)} className="rounded-full border border-line px-4 py-2.5 max-sm:min-h-[50px] max-sm:w-full max-sm:py-3.5 max-sm:text-center text-[15px] hover:bg-page">
          Descargar .ics
        </button>
        {isAdmin && (
          <button onClick={onEdit} className="ml-auto rounded-lg px-4 py-2.5 text-[15px] text-mute hover:bg-page hover:text-ink">
            ✎ Editar
          </button>
        )}
      </div>
      </div>
    </Modal>
  );
}
