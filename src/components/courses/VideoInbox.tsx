"use client";

import Link from "next/link";
import { useRef, useState, useTransition } from "react";
import { publishVideos, readVideoLinks, removeHungVideos, setVideoSkipped } from "@/lib/core/client-actions";
import type { InboxModule, InboxVideo } from "@/lib/courses/inbox";
import type { Hung } from "@/lib/courses/inbox-actions";

type Edit = { title?: string; moduleId?: string; first?: boolean };
const CARD = "rounded-[24px] bg-white p-4 ring-1 ring-black/[.08] sm:p-5";
const ago = (at: number) => {
  const d = Math.floor((Date.now() - at) / 864e5);
  return d <= 0 ? "hoy" : d === 1 ? "ayer" : d < 30 ? `hace ${d} días` : new Date(at).toLocaleDateString("es-ES", { day: "numeric", month: "long", timeZone: "Europe/Madrid" });
};

/** Colgar vídeos: cada uno sale con su título y su curso ya puestos; se corrige lo que haga falta y se cuelga con un toque. */
export default function VideoInbox({ modules, videos, error }: { modules: InboxModule[]; videos: InboxVideo[]; error: boolean }) {
  const [raw, setRaw] = useState("");
  const [pasted, setPasted] = useState<InboxVideo[]>([]);
  const [edits, setEdits] = useState<Record<string, Edit>>({});
  const [done, setDone] = useState<Record<string, Hung>>({});
  const [skipped, setSkipped] = useState<Record<string, boolean>>({});
  const [visible, setVisible] = useState(true);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [reading, startRead] = useTransition();
  const [busy, startHang] = useTransition();
  const lock = useRef(false);
  const byId = new Map(modules.map((m) => [m.id, m]));

  const own = new Set(pasted.map((v) => v.key));
  const channel = videos.filter((v) => !own.has(v.key));
  const isOut = (v: InboxVideo) => skipped[v.key] ?? v.skipped;
  const pending = channel.filter((v) => !v.short && !isOut(v) && (!v.placed.length || done[v.key]));
  const rest = channel.filter((v) => !pending.includes(v));
  const rows = [...pasted, ...pending];

  const moduleOf = (v: InboxVideo) => edits[v.key]?.moduleId ?? v.suggest[0] ?? "";
  const titleOf = (v: InboxVideo, plus = 0) => {
    const e = edits[v.key];
    if (e?.title !== undefined) return e.title;
    // Si las lecciones de ese módulo van numeradas, el número que le toca
    const next = e?.first ? null : byId.get(moduleOf(v))?.next;
    if (!next || !v.title) return v.title;
    const digits = next.replace(/\D/g, "");
    return `${String(Number(digits) + plus).padStart(digits.length, "0")}. ${v.title}`;
  };
  const edit = (v: InboxVideo, e: Edit) => setEdits((s) => ({ ...s, [v.key]: { ...s[v.key], ...e } }));

  function read(text: string) {
    if (!text.trim()) return;
    setMsg(null);
    startRead(async () => {
      try {
        const found = await readVideoLinks(text);
        if (!found.length) return setMsg({ ok: false, text: "Ahí no hay ningún enlace de vídeo. Vale de YouTube, Vimeo, Loom o Drive." });
        setPasted((p) => [...found, ...p.filter((x) => !found.some((f) => f.key === x.key))]);
        setRaw("");
      } catch (e) {
        setMsg({ ok: false, text: (e as Error).message });
      }
    });
  }

  /** Lo que se va a colgar. En bloque, los numerados siguen la cuenta por fecha (el más viejo, primero). */
  function plan(list: InboxVideo[]) {
    const count = new Map<string, number>();
    const order = list.every((v) => v.at) ? [...list].sort((a, b) => a.at! - b.at!) : list;
    return order.map((v) => {
      const moduleId = moduleOf(v);
      const n = count.get(moduleId) ?? 0;
      if (!edits[v.key]?.first) count.set(moduleId, n + 1);
      return { key: v.key, url: v.url, title: titleOf(v, n), moduleId, first: !!edits[v.key]?.first, at: v.at };
    });
  }

  function hang(list: InboxVideo[]) {
    if (lock.current) return;
    lock.current = true;
    setMsg(null);
    const items = plan(list);
    startHang(async () => {
      try {
        const out = await publishVideos(items.map((i) => ({ url: i.url, title: i.title, moduleId: i.moduleId, first: i.first, at: i.at })), visible);
        setDone((d) => {
          const next = { ...d };
          for (const h of out) {
            const it = items.find((i) => !next[i.key] && i.title.replace(/\s+/g, " ").trim() === h.title && byId.get(i.moduleId)?.courseId === h.courseId);
            if (it) next[it.key] = h;
          }
          return next;
        });
      } catch (e) {
        setMsg({ ok: false, text: (e as Error).message });
      } finally {
        lock.current = false;
      }
    });
  }

  function undo(v: InboxVideo) {
    setMsg(null);
    startHang(async () => {
      try {
        await removeHungVideos([done[v.key].id]);
        setDone((d) => Object.fromEntries(Object.entries(d).filter(([k]) => k !== v.key)));
      } catch (e) {
        setMsg({ ok: false, text: (e as Error).message });
      }
    });
  }

  function skip(v: InboxVideo, on: boolean) {
    if (own.has(v.key)) return setPasted((p) => p.filter((x) => x.key !== v.key));
    setSkipped((s) => ({ ...s, [v.key]: on }));
    startHang(async () => {
      try {
        await setVideoSkipped(v.key, on);
      } catch (e) {
        setSkipped((s) => ({ ...s, [v.key]: !on }));
        setMsg({ ok: false, text: (e as Error).message });
      }
    });
  }

  const ready = rows.filter((v) => !done[v.key] && moduleOf(v) && titleOf(v).trim() && !v.warn);
  const row = (v: InboxVideo) => {
    const h = done[v.key];
    if (h)
      return (
        <li key={v.key} className={`${CARD} flex flex-wrap items-center gap-x-4 gap-y-2`} role="status">
          <span aria-hidden className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#14161f] text-[20px] font-bold text-white">
            ✓
          </span>
          <span className="min-w-0 flex-1 basis-60 text-[17px]">
            <b className="font-semibold">{h.title}</b>
            <span className="block text-[15px] text-mute">Colgado en {h.course}</span>
          </span>
          <Link href={`/classroom/${h.courseId}?md=${h.id}`} className="inline-flex min-h-11 items-center rounded-full bg-black/[.05] px-4 text-[15px] font-semibold">
            Ver lección
          </Link>
          <button type="button" disabled={busy} onClick={() => undo(v)} className="min-h-11 px-2 text-[15px] text-[#0060c7] underline disabled:opacity-50">
            Deshacer
          </button>
        </li>
      );
    const mod = moduleOf(v);
    const options = [...new Set([...v.suggest, ...(mod ? [mod] : [])])].filter((id) => byId.has(id));
    const first = !!edits[v.key]?.first;
    return (
      <li key={v.key} className={CARD}>
        <div className="flex gap-4 max-sm:flex-col max-sm:gap-3">
          <a href={v.url} target="_blank" rel="noreferrer" className="relative block aspect-video shrink-0 self-start overflow-hidden rounded-[14px] bg-black/[.06] max-sm:w-full sm:w-[190px]" aria-label="Ver el vídeo">
            {v.thumb && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={v.thumb} alt="" loading="lazy" className="h-full w-full object-cover" />
            )}
          </a>
          <div className="min-w-0 flex-1 space-y-3">
            <textarea
              rows={2}
              value={titleOf(v)}
              onChange={(e) => edit(v, { title: e.target.value.replace(/\n/g, " ") })}
              maxLength={200}
              aria-label="Título de la lección"
              placeholder="Título de la lección"
              className="w-full resize-none rounded-[14px] bg-black/[.04] px-3.5 py-2.5 text-[17px] font-semibold leading-snug outline-none focus:bg-white focus:ring-2 focus:ring-[#0071e3]"
            />
            {(v.at || v.placed.length > 0) && (
              <p className="text-[15px] text-mute">
                {v.at ? `Subido ${ago(v.at)}` : ""}
                {v.placed.length > 0 && <b className="font-semibold text-[#14161f]">⚠ Ya está en {v.placed.map((p) => p.course).join(", ")}</b>}
              </p>
            )}
            {v.warn && <p className="rounded-[14px] bg-[#fff4e5] px-3.5 py-2.5 text-[15px] text-[#5c3b00]">⚠ {v.warn}</p>}
            <div role="radiogroup" aria-label="Curso" className="flex flex-wrap gap-2">
              {options.map((id) => {
                const m = byId.get(id)!;
                const on = id === mod;
                return (
                  <button
                    key={id}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => edit(v, { moduleId: id })}
                    className={`min-h-11 rounded-full px-4 text-left text-[15px] ${on ? "bg-[#14161f] font-semibold text-white" : "bg-black/[.05] hover:bg-black/[.09]"}`}
                  >
                    {on ? "✓ " : ""}
                    {m.course}
                    {m.title !== m.course ? ` · ${m.title}` : ""}
                  </button>
                );
              })}
              <select
                value=""
                onChange={(e) => e.target.value && edit(v, { moduleId: e.target.value })}
                aria-label="Otro curso"
                className="min-h-11 w-[150px] rounded-full bg-transparent px-3 text-[15px] text-[#0060c7] ring-1 ring-black/10"
              >
                <option value="">Otro curso…</option>
                {modules.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.course}
                    {m.title !== m.course ? ` · ${m.title}` : ""}
                    {m.draft ? " (borrador)" : ""}
                  </option>
                ))}
              </select>
            </div>
            {mod && byId.get(mod)?.draft && <p className="text-[15px] text-mute">⚠ Ese curso está en borrador: los alumnos no lo verán hasta que lo publiques.</p>}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <button
                type="button"
                disabled={busy || !mod || !titleOf(v).trim()}
                onClick={() => hang([v])}
                className="min-h-12 rounded-full bg-[#0071e3] px-7 text-[17px] font-semibold text-white disabled:opacity-40 max-sm:w-full"
              >
                {busy ? "Un momento…" : "Colgar"}
              </button>
              <label className="flex min-h-11 items-center gap-2 text-[15px]">
                <input type="checkbox" checked={first} onChange={(e) => edit(v, { first: e.target.checked })} className="h-5 w-5" />
                El primero del curso
              </label>
              <button type="button" onClick={() => skip(v, true)} className="min-h-11 text-[15px] text-mute underline">
                {own.has(v.key) ? "Quitar" : "Este no lo cuelgo"}
              </button>
            </div>
          </div>
        </div>
      </li>
    );
  };

  return (
    <div className="mt-6 space-y-6">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          read(raw);
        }}
        className={CARD}
      >
        <label htmlFor="enlaces" className="text-[17px] font-semibold">
          Pega uno o varios enlaces
        </label>
        <div className="mt-2 flex gap-2 max-sm:flex-col">
          <textarea
            id="enlaces"
            rows={1}
            value={raw}
            onChange={(e) => setRaw(e.target.value)}
            onPaste={(e) => {
              const t = e.clipboardData.getData("text");
              if (!raw.trim() && t.trim()) {
                e.preventDefault();
                setRaw(t);
                read(t);
              }
            }}
            placeholder="https://youtu.be/…"
            className="min-h-12 min-w-0 flex-1 resize-none rounded-[14px] bg-black/[.04] px-4 py-3 text-[17px] outline-none focus:bg-white focus:ring-2 focus:ring-[#0071e3]"
          />
          <button disabled={reading || !raw.trim()} className="min-h-12 rounded-full bg-[#14161f] px-6 text-[16px] font-semibold text-white disabled:opacity-40">
            {reading ? "Leyendo…" : "Añadir"}
          </button>
        </div>
      </form>

      {msg && (
        <p role="alert" className="rounded-[18px] bg-[#fff4e5] px-5 py-3.5 text-[16px] text-[#5c3b00]">
          ⚠ {msg.text}
        </p>
      )}
      {error && <p className="rounded-[18px] bg-[#fff4e5] px-5 py-3.5 text-[16px] text-[#5c3b00]">⚠ Ahora mismo YouTube no deja leer la lista de tu canal. Pega el enlace arriba y ya está.</p>}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-[22px] font-semibold tracking-[-0.02em]">{ready.length ? `Por colgar: ${ready.length}` : rows.length ? "Por colgar" : "Todo colgado"}</h2>
        <div className="flex flex-wrap items-center gap-4">
          <label className="flex min-h-11 items-center gap-2 text-[15px]">
            <input type="checkbox" checked={visible} onChange={(e) => setVisible(e.target.checked)} className="h-5 w-5" />
            Los alumnos lo ven ya
          </label>
          {ready.length > 1 && (
            <button
              type="button"
              disabled={busy}
              onClick={() => confirm(`¿Colgar estos ${ready.length} vídeos?\n\n${plan(ready).map((i) => `• ${i.title}\n   → ${byId.get(i.moduleId)?.course}`).join("\n")}`) && hang(ready)}
              className="min-h-11 rounded-full bg-[#14161f] px-5 text-[15px] font-semibold text-white disabled:opacity-40"
            >
              Colgar los {ready.length}
            </button>
          )}
        </div>
      </div>
      {rows.length ? <ul className="space-y-4">{rows.map(row)}</ul> : !error && <p className="text-[17px] text-mute">Los últimos vídeos de tu canal ya están en algún curso.</p>}

      {rest.length > 0 && (
        <details className={CARD}>
          <summary className="min-h-11 cursor-pointer text-[17px] font-semibold">Los demás del canal ({rest.length})</summary>
          <ul className="mt-3 divide-y divide-black/[.06]">
            {rest.map((v) => (
              <li key={v.key} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3">
                <span className="min-w-0 flex-1 basis-64 text-[16px]">
                  {v.title}
                  <span className="block text-[14px] text-mute">{v.placed.length ? `✓ En ${v.placed.map((p) => p.course).join(", ")}` : isOut(v) ? "No lo cuelgas" : "Es un Short"}</span>
                </span>
                {v.placed.length ? (
                  <Link href={`/classroom/${v.placed[0].courseId}?md=${v.placed[0].lessonId}`} className="inline-flex min-h-11 items-center text-[15px] text-[#0060c7]">
                    Ver
                  </Link>
                ) : (
                  <button type="button" onClick={() => (isOut(v) ? skip(v, false) : setPasted((p) => [v, ...p]))} className="min-h-11 text-[15px] text-[#0060c7]">
                    Colgarlo
                  </button>
                )}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
