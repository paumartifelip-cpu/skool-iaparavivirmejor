"use client";

import { useRouter } from "next/navigation";
import { useEffect, useOptimistic, useRef, useState, useTransition, type PointerEvent as Press } from "react";
import { createPortal } from "react-dom";
import type { TrioRow } from "@/lib/billing/trio";
import { openTrio, setTrioGroup } from "@/lib/billing/trio-actions";

const PLAN: Record<string, string> = { mensual: "Plan mensual", anual: "Plan anual" };
const btn = "min-h-12 rounded-full px-5 text-[16px] font-bold disabled:opacity-60";
const first = (n: string) => n.split(" ")[0];

const NONE = "ninguno";
const NEW = "nuevo";
type Drag = { id: string; x: number; y: number; over: string | null };

const Who = ({ p }: { p: TrioRow }) => (
  <span className="block min-w-0 flex-1 text-left [overflow-wrap:anywhere]">
    <b className="block text-[18px] leading-snug">{p.name}</b>
    <span className="block text-[16px] text-mute">{p.email}</span>
    <span className="block text-[16px] text-mute">{p.paga ? `✓ Pagado · ${PLAN[p.plan ?? ""] ?? "Plan"}` : "✕ Ya no está pagando"}</span>
  </span>
);

/** Pau arrastra a cada persona a su grupo de 3 (en el móvil, por el asa ⠿). También vale tocar a la persona y luego el sitio. */
export default function Grupos({ list: saved, code }: { list: TrioRow[]; code: string | null }) {
  const router = useRouter();
  const [busy, start] = useTransition();
  // Se ve en su sitio nada más soltarla, sin esperar a que se guarde
  const [list, place] = useOptimistic(saved, (l: TrioRow[], m: { id: string; grupo: string | null }) => l.map((p) => (p.id === m.id ? { ...p, grupo: m.grupo } : p)));
  const [drag, setDrag] = useState<Drag | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const dragged = useRef(false);
  const stop = useRef<(() => void) | null>(null);
  useEffect(() => () => stop.current?.(), []);
  const [err, setErr] = useState("");
  const [copied, setCopied] = useState(false);
  // Grupo incompleto que Pau quiere abrir igualmente: se pregunta antes
  const [sure, setSure] = useState<string | null>(null);
  // Los que van pagando salen solos
  useEffect(() => {
    const t = setInterval(() => !document.hidden && router.refresh(), 15_000);
    return () => clearInterval(t);
  }, [router]);
  const run = (fn: () => Promise<unknown>) =>
    start(async () => {
      setErr("");
      setSure(null);
      const r = await fn().catch(() => ({ actionError: "No se ha guardado. Prueba otra vez." }));
      if (r && typeof r === "object" && "actionError" in r) setErr(String(r.actionError));
    });

  const loose = list.filter((p) => !p.grupo && !p.dentro);
  const groups = [...new Set(list.map((p) => p.grupo).filter((g): g is string => !!g))].map((id, i) => ({ id, num: i + 1, people: list.filter((p) => p.grupo === id) }));
  // Un grupo abierto con dos sigue aquí: el tercero puede pagar más tarde
  const open = groups
    .filter((g) => g.people.length < 3 || g.people.some((p) => !p.dentro))
    // Primero los que tienen sitio, para no arrastrar tan lejos
    .sort((a, b) => Number(a.people.length >= 3) - Number(b.people.length >= 3));
  const done = groups.filter((g) => !open.includes(g));

  const move = (id: string, zone: string) => {
    setPicked(null);
    const p = list.find((x) => x.id === id);
    const grupo = zone === NONE ? null : zone;
    if (!p || p.dentro || p.grupo === grupo) return;
    if (grupo && list.filter((x) => x.grupo === grupo).length >= 3) return setErr("Ese grupo ya tiene 3 personas. Saca antes a una.");
    run(() => {
      place({ id, grupo });
      return setTrioGroup(id, grupo);
    });
  };

  const grab = (e: Press<HTMLButtonElement>, id: string) => {
    dragged.current = false;
    // Con el dedo, solo desde el asa: el resto de la ficha deja bajar por la página
    if (busy || e.button !== 0 || (e.pointerType !== "mouse" && !(e.target as Element).closest("[data-asa]"))) return;
    stop.current?.();
    const { pointerId, clientX, clientY } = e;
    let x = clientX;
    let y = clientY;
    const zone = () => document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-zona]")?.dataset.zona ?? null;
    const show = () => setDrag({ id, x, y, over: zone() });
    const onMove = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      x = ev.clientX;
      y = ev.clientY;
      if (!dragged.current && Math.hypot(x - clientX, y - clientY) < 6) return;
      dragged.current = true;
      show();
    };
    const onUp = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      const to = dragged.current ? zone() : null;
      end();
      if (to) move(id, to);
    };
    const onKey = (ev: KeyboardEvent) => ev.key === "Escape" && end();
    // Cerca del borde, la página baja o sube sola
    const t = setInterval(() => {
      const d = y < 90 ? -14 : y > innerHeight - 90 ? 14 : 0;
      if (!dragged.current || !d) return;
      scrollBy({ top: d, behavior: "instant" });
      show();
    }, 16);
    const end = () => {
      clearInterval(t);
      removeEventListener("pointermove", onMove);
      removeEventListener("pointerup", onUp);
      removeEventListener("pointercancel", end);
      removeEventListener("keydown", onKey);
      stop.current = null;
      setDrag(null);
    };
    addEventListener("pointermove", onMove);
    addEventListener("pointerup", onUp);
    addEventListener("pointercancel", end);
    addEventListener("keydown", onKey);
    stop.current = end;
  };

  const moving = drag?.id ?? picked;
  const flying = drag && list.find((p) => p.id === drag.id);
  const chosen = picked ? list.find((p) => p.id === picked) : undefined;
  const lit = (zone: string) => (drag?.over === zone ? "outline-4 outline-[#14161f]" : "outline-0");

  const card = (p: TrioRow) =>
    p.dentro ? (
      <div key={p.id} className="flex items-center gap-3 rounded-[18px] bg-black/[.04] p-4">
        <Who p={p} />
        <span className="text-[16px] font-semibold">Ya dentro</span>
      </div>
    ) : (
      <button
        key={p.id}
        type="button"
        data-persona={p.id}
        aria-pressed={picked === p.id}
        onPointerDown={(e) => grab(e, p.id)}
        onClick={() => {
          if (dragged.current) dragged.current = false;
          else setPicked(picked === p.id ? null : p.id);
        }}
        className={`flex w-full cursor-grab select-none items-center gap-2 rounded-[18px] border-2 bg-white py-3 pl-1 pr-4 ${picked === p.id ? "border-[#14161f]" : "border-black/[.12]"} ${drag?.id === p.id ? "opacity-40" : ""}`}
      >
        <span data-asa aria-hidden className="grid h-14 w-12 shrink-0 touch-none place-items-center text-[26px] text-mute">⠿</span>
        <Who p={p} />
      </button>
    );
  const hole = (zone: string, key: number) => (
    <button
      key={`hueco${key}`}
      type="button"
      disabled={!picked || busy}
      onClick={() => picked && move(picked, zone)}
      className={`min-h-[64px] w-full rounded-[18px] border-2 border-dashed px-4 text-[16px] ${moving ? "border-[#14161f] font-bold" : "border-black/25 text-mute"}`}
    >
      {chosen ? `Poner aquí a ${first(chosen.name)}` : drag ? "Soltar aquí" : "Sitio libre"}
    </button>
  );

  return (
    <div className="space-y-8">
      <section className="rounded-[24px] bg-white p-5">
        <p className="text-[16px] text-mute">El cupón para pasar a cada grupo</p>
        {code ? (
          <div className="mt-1 flex flex-wrap items-center justify-between gap-3">
            <b className="text-[26px] tracking-[.04em] [overflow-wrap:anywhere]">{code}</b>
            <button type="button" onClick={() => void navigator.clipboard.writeText(code).then(() => setCopied(true))} className={`${btn} bg-[#14161f] text-white`}>
              {copied ? "✓ Copiado" : "Copiar"}
            </button>
          </div>
        ) : (
          <b className="mt-1 block text-[18px]">Todavía no hay cupón.</b>
        )}
      </section>

      {err && <p role="alert" className="rounded-[20px] bg-[#fdecec] px-5 py-4 text-[16px] font-semibold text-[#b91c1c]">{err}</p>}

      <div className="grid items-start gap-8 lg:grid-cols-2">
        <section data-zona={NONE} className={`rounded-[24px] bg-white p-5 lg:sticky lg:top-24 ${lit(NONE)}`}>
          <h2 className="text-[22px] font-extrabold">Sin grupo ({loose.length})</h2>
          <p className="mb-4 mt-1 text-[16px] leading-snug text-mute">
            {loose.length ? "Arrastra a cada persona a su grupo, cogiéndola por los puntitos. O tócala y luego toca el sitio." : "Nadie por ahora. Cuando alguien pague con el cupón, saldrá aquí solo."}
          </p>
          <div className="grid gap-3">
            {loose.map(card)}
            {chosen?.grupo && (
              <button type="button" disabled={busy} onClick={() => move(chosen.id, NONE)} className="min-h-[64px] rounded-[18px] border-2 border-dashed border-[#14161f] px-4 text-[16px] font-bold">
                Sacar a {first(chosen.name)} del grupo
              </button>
            )}
          </div>
        </section>

        <section className="grid gap-4">
          {!open.some((g) => g.id === NEW) && (
            <div data-zona={NEW} className={`rounded-[24px] bg-white p-5 ${lit(NEW)}`}>
              <h2 className="mb-3 text-[20px] font-extrabold">+ Grupo nuevo</h2>
              <div className="grid gap-3">{[0, 1, 2].map((n) => hole(NEW, n))}</div>
            </div>
          )}
          {open.map((g) => {
            const paid = g.people.filter((p) => p.paga).length;
            const ready = paid >= 3;
            const waiting = g.people.some((p) => !p.dentro);
            return (
              <div key={g.id} data-zona={g.id} className={`rounded-[24px] bg-white p-5 ${lit(g.id)}`}>
                <h2 className="text-[20px] font-extrabold">Grupo {g.num}</h2>
                <p className="mb-3 text-[16px] font-semibold">{ready ? "✓ Han pagado los tres" : `Han pagado ${paid} de 3`}</p>
                <div className="grid gap-3">
                  {g.people.map(card)}
                  {Array.from({ length: Math.max(0, 3 - g.people.length) }, (_, n) => hole(g.id, n))}
                </div>
                {!waiting ? null : ready ? (
                  <button type="button" disabled={busy} onClick={() => run(() => openTrio(g.id, false))} className={`${btn} mt-4 w-full bg-[#1e7d3a] text-white`}>
                    {busy ? "Guardando…" : "Validar y dejar entrar a los tres"}
                  </button>
                ) : sure === g.id ? (
                  <div className="mt-4 rounded-[18px] bg-[#fff4e5] p-4">
                    <p className="text-[16px] font-semibold">No han pagado los tres. ¿Dejas entrar igualmente a los que sí han pagado?</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button type="button" disabled={busy} onClick={() => run(() => openTrio(g.id, true))} className={`${btn} bg-[#14161f] text-white`}>Sí, que entren</button>
                      <button type="button" onClick={() => setSure(null)} className={`${btn} bg-black/[.06]`}>No, esperar</button>
                    </div>
                  </div>
                ) : (
                  g.people.some((p) => p.paga && !p.dentro) && (
                    <button type="button" onClick={() => setSure(g.id)} className="mt-2 min-h-12 text-[16px] font-semibold underline underline-offset-4">
                      Dejar entrar sin esperar
                    </button>
                  )
                )}
              </div>
            );
          })}
        </section>
      </div>

      {!!done.length && (
        <section>
          <h2 className="mb-3 text-[22px] font-extrabold">Ya dentro ({done.length})</h2>
          <ul className="divide-y divide-black/[.07] overflow-hidden rounded-[24px] bg-white">
            {done.map((g) => (
              <li key={g.id} className="px-5 py-4 text-[17px]">✓ {g.people.map((p) => p.name).join(", ")}</li>
            ))}
          </ul>
        </section>
      )}

      {drag && flying
        ? createPortal(
            <div aria-hidden style={{ left: drag.x, top: drag.y }} className="pointer-events-none fixed z-[999] w-[260px] -translate-x-6 -translate-y-1/2 -rotate-2 rounded-[18px] border-2 border-[#14161f] bg-white px-4 py-3 shadow-2xl">
              <b className="block truncate text-[18px]">{flying.name}</b>
              <span className="block truncate text-[16px] text-mute">{flying.email}</span>
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
