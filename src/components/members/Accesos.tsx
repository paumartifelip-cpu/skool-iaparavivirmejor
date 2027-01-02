"use client";

import Link from "next/link";
import { useState, useSyncExternalStore, useTransition } from "react";
import type { AccesoFila, AccesoUso } from "@/lib/auth/accesos";
import { createAcceso, setAccesoOff } from "@/lib/auth/invite-actions";
import { planDaysLeft, planDia, trialDaysLeft } from "@/lib/billing/trial";
import { whatsappLink } from "@/lib/community/whatsapp";
import { isActionFailure } from "@/lib/core/errors";

const noop = () => () => {};
const ms = (sql: string) => Date.parse(sql.replace(" ", "T") + "Z");
const dia = (sql: string, menos = 0) => new Date(ms(sql) - menos).toLocaleDateString("es-ES", { day: "numeric", month: "short", timeZone: "Europe/Madrid" });
const dias = (n: number) => (n === 1 ? "1 día" : `${n} días`);

const PRIMARY = "inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-[#14161f] px-6 text-[16px] font-semibold text-white hover:bg-black disabled:opacity-50";
const SECOND = "inline-flex min-h-12 items-center justify-center rounded-full bg-[#f2f2f6] px-4 text-[16px] font-semibold text-ink hover:bg-[#e8e8ee] disabled:opacity-50";
const INPUT = "min-h-12 w-full rounded-2xl bg-[#f2f2f6] px-4 text-[17px] text-ink outline-none focus:ring-2 focus:ring-[#14161f]";
const LABEL = "block text-[16px] font-semibold text-ink";
const RAPIDOS = [3, 7, 15, 30];

/** Cómo está la cuenta de quien entró con el acceso, en palabras. */
function estado(u: AccesoUso): string {
  if (!u.id) return "cuenta borrada";
  if (u.access !== "pago") return "ya tiene acceso libre";
  if (u.sub && ["active", "trialing", "past_due"].includes(u.sub)) return "ya es miembro de pago";
  if (u.tipo === "skool" && u.until) {
    const n = planDaysLeft(u.until);
    return n < 0 ? `su plan acabó el ${planDia(u.until)}` : `su plan acaba el ${planDia(u.until)} (${n === 0 ? "hoy" : `faltan ${dias(n)}`})`;
  }
  const d = trialDaysLeft(u.until);
  return d > 0 ? (d === 1 ? "le queda 1 día" : `le quedan ${d} días`) : "se le ha terminado";
}

/** Hoy en España más n días, como lo escribe la casilla de fecha (AAAA-MM-DD), y al revés. */
const hoyEs = () => Date.parse(new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Madrid" }) + "T00:00:00Z");
const fechaEn = (n: number) => new Date(hoyEs() + n * 864e5).toISOString().slice(0, 10);

/** Solo Pau: crear un acceso con nombre y con los días que quiera, y ver quién lo usa (Pau, 1-1-2027). */
export default function Accesos({ accesos }: { accesos: AccesoFila[] }) {
  const [kind, setKind] = useState<"skool" | "gratis">("skool");
  const [faltan, setFaltan] = useState("");
  const [renueva, setRenueva] = useState("");
  const [name, setName] = useState("");
  const [days, setDays] = useState("7");
  const [people, setPeople] = useState("1");
  const [until, setUntil] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [nuevo, setNuevo] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function crear(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    start(async () => {
      const r = await createAcceso({ kind, name, days: Number(days), people: Number(people), until: kind === "skool" ? renueva : until });
      if (isActionFailure(r)) return setError(r.actionError);
      setNuevo(r);
      setName("");
      setPeople("1");
      setUntil("");
      setFaltan("");
      setRenueva("");
    });
  }

  return (
    <section aria-labelledby="accesos-titulo" className="mb-4 rounded-[22px] bg-white p-5 max-sm:p-4">
      <h2 id="accesos-titulo" className="text-[20px] font-bold tracking-[-0.01em] text-ink">Crear un acceso</h2>
      <p className="mt-1 text-[16px] leading-snug text-ink-2">Un enlace para cada persona. Tú dices hasta cuándo puede entrar.</p>

      <form onSubmit={crear} noValidate className="mt-5 grid gap-5">
        <div role="group" aria-label="Tipo de acceso" className="grid gap-2 sm:grid-cols-2">
          {([["skool", "Ya ha pagado en Skool", "Entra hasta el día de su renovación"], ["gratis", "Invitación gratis", "Entra los días que tú digas"]] as const).map(([k, t, d]) => (
            <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)} className={`min-h-16 rounded-2xl px-4 py-3 text-left ${kind === k ? "bg-[#14161f] text-white" : "bg-[#f2f2f6] text-ink hover:bg-[#e8e8ee]"}`}>
              <span className="block text-[17px] font-semibold">{kind === k ? "✓ " : ""}{t}</span>
              <span className={`block text-[16px] ${kind === k ? "text-white/80" : "text-ink-2"}`}>{d}</span>
            </button>
          ))}
        </div>
        <div>
          <label htmlFor="acceso-nombre" className={LABEL}>¿Para quién es?</label>
          <input id="acceso-nombre" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} autoComplete="off" placeholder="Por ejemplo: Marta, de Skool" className={`${INPUT} mt-2`} />
          <p className="mt-1.5 text-[16px] text-ink-2">Solo lo ves tú.</p>
        </div>
        {kind === "skool" && (
          <div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="acceso-faltan" className={LABEL}>¿Cuántos días le quedan?</label>
                <input
                  id="acceso-faltan"
                  inputMode="numeric"
                  placeholder="Por ejemplo: 117"
                  value={faltan}
                  onChange={(e) => {
                    const v = e.target.value.replace(/\D/g, "").slice(0, 3);
                    setFaltan(v);
                    setRenueva(v ? fechaEn(Number(v)) : "");
                  }}
                  className={`${INPUT} mt-2`}
                />
              </div>
              <div>
                <label htmlFor="acceso-renueva" className={LABEL}>O el día que se renueva</label>
                <input
                  id="acceso-renueva"
                  type="date"
                  value={renueva}
                  onChange={(e) => {
                    const v = e.target.value;
                    setRenueva(v);
                    const n = Math.round((Date.parse(`${v}T00:00:00Z`) - hoyEs()) / 864e5);
                    setFaltan(n >= 0 ? String(n) : "");
                  }}
                  className={`${INPUT} mt-2`}
                />
              </div>
            </div>
            <p className="mt-2 text-[16px] text-ink-2">Rellena solo una: la otra se pone sola. Da igual el día que entre: su plan acaba en esa fecha.</p>
          </div>
        )}
        {kind === "gratis" && (<>
        <div>
          <label htmlFor="acceso-dias" className={LABEL}>¿Cuántos días?</label>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {RAPIDOS.map((n) => (
              <button key={n} type="button" aria-pressed={days === String(n)} onClick={() => setDays(String(n))} className={`min-h-12 min-w-14 rounded-full px-4 text-[17px] font-semibold ${days === String(n) ? "bg-[#14161f] text-white" : "bg-[#f2f2f6] text-ink hover:bg-[#e8e8ee]"}`}>
                {n}
              </button>
            ))}
            <span className="flex items-center gap-2">
              <input id="acceso-dias" inputMode="numeric" value={days} onChange={(e) => setDays(e.target.value.replace(/\D/g, "").slice(0, 3))} className={`${INPUT} !w-20 text-center font-semibold`} />
              <span className="text-[16px] text-ink-2">o el número que quieras</span>
            </span>
          </div>
        </div>
        <details>
          <summary className="flex min-h-12 w-fit cursor-pointer items-center text-[16px] font-semibold text-ink-2 hover:text-ink">Más opciones</summary>
          <div className="mt-2 grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="acceso-personas" className={LABEL}>¿Cuántas personas pueden usarlo?</label>
              <input id="acceso-personas" inputMode="numeric" value={people} onChange={(e) => setPeople(e.target.value.replace(/\D/g, "").slice(0, 3))} className={`${INPUT} mt-2`} />
            </div>
            <div>
              <label htmlFor="acceso-fecha" className={LABEL}>¿Hasta qué día se puede usar?</label>
              <input id="acceso-fecha" type="date" value={until} onChange={(e) => setUntil(e.target.value)} className={`${INPUT} mt-2`} />
              <p className="mt-1.5 text-[16px] text-ink-2">Vacío: sin fecha límite. Los días empiezan cuando entra.</p>
            </div>
          </div>
        </details>
        </>)}
        {error && <p role="alert" className="text-[16px] font-semibold text-[#b91c1c]">{error}</p>}
        <button type="submit" disabled={pending} className={`${PRIMARY} sm:w-fit`}>{pending ? "Creando…" : "Crear acceso"}</button>
      </form>

      {accesos.length > 0 && (
        <>
          <h3 className="mt-7 border-t border-black/[.07] pt-5 text-[17px] font-bold text-ink">Tus accesos ({accesos.length})</h3>
          <ul className="mt-1 divide-y divide-black/[.07]">
            {accesos.map((a) => (
              <Fila key={a.id} a={a} nuevo={a.code === nuevo} />
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

function Fila({ a, nuevo }: { a: AccesoFila; nuevo: boolean }) {
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const origin = useSyncExternalStore(noop, () => window.location.origin, () => "");
  const ahora = useSyncExternalStore(noop, () => Math.floor(Date.now() / 6e4) * 6e4, () => 0);
  const url = `${origin}/invitacion/${a.code}`;
  const lleno = a.usos.length >= a.max_uses;
  const limite = a.ends_at ?? a.expires_at;
  const caducado = !!limite && ahora > 0 && ms(limite) <= ahora;
  const abierto = !a.off && !lleno && !caducado;
  const message = a.ends_at
    ? `¡Hola! Ya puedes entrar en la nueva escuela IA para Vivir Mejor.\nTu plan de Skool también vale aquí: lo tienes pagado hasta el ${planDia(a.ends_at)}. No pagas nada ahora.\nToca el enlace, crea tu cuenta y entra:\n${url}\nEntra siempre con el mismo email y no perderás nada de lo que hagas aquí. Lo que hiciste en Skool no se copia: aquí empiezas de nuevo.`
    : `¡Hola! Te doy acceso a la nueva escuela IA para Vivir Mejor durante ${dias(a.days)}.\nToca el enlace, crea tu cuenta y entra (no hace falta tarjeta):\n${url}`;
  const cabecera = a.off ? "Apagado" : caducado && !lleno ? "Caducado" : a.usos.length === 0 ? "Sin usar todavía" : a.max_uses > 1 ? `${a.usos.length} de ${a.max_uses} personas` : "Usado";

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      /* sin permiso para copiar: el enlace sigue a la vista */
    }
  }
  const cambiar = () =>
    start(async () => {
      setError(null);
      const r = await setAccesoOff(a.id, !a.off);
      if (isActionFailure(r)) setError(r.actionError);
    });

  return (
    <li className={`py-4 ${nuevo ? "-mx-3 rounded-2xl bg-[#f7f7fa] px-3" : ""}`}>
      {nuevo && <p role="status" className="mb-1 text-[16px] font-semibold text-ink">✓ Creado. Ya se lo puedes mandar.</p>}
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <p className="min-w-0 break-words text-[18px] font-bold text-ink">{a.name}</p>
        <p className="text-[16px] font-semibold text-ink-2">{cabecera}</p>
      </div>
      <p className="text-[16px] text-ink-2">
        {a.ends_at ? `Plan de Skool · hasta el ${planDia(a.ends_at)}` : dias(a.days)}
        {a.max_uses > 1 && ` · hasta ${a.max_uses} personas`}
        {a.expires_at && ` · se puede usar hasta el ${dia(a.expires_at, 1000)}`}
      </p>
      {a.usos.length > 0 && (
        <ul className="mt-2 grid gap-1">
          {a.usos.map((u, i) => (
            <li key={u.id ?? i} className="text-[16px] text-ink-2">
              {u.id ? (
                <Link prefetch={false} href={`/members/${u.id}`} className="inline-flex min-h-12 items-center font-semibold text-ink underline underline-offset-4">{u.name}</Link>
              ) : (
                "Alguien"
              )}{" "}
              · entró el {dia(u.at)} · {estado(u)}
            </li>
          ))}
        </ul>
      )}
      {abierto && (
        <>
          <p className="mt-2 break-all text-[16px] text-ink select-all">{url.replace(/^https?:\/\//, "")}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={copy} aria-live="polite" className={`${PRIMARY} max-sm:w-full`}>{copied ? "✓ Copiado" : "Copiar enlace"}</button>
            <a href={whatsappLink(message)} target="_blank" rel="noreferrer" className={`${SECOND} max-sm:flex-1`}>WhatsApp</a>
            <button type="button" disabled={pending} onClick={cambiar} className={`${SECOND} max-sm:flex-1`}>{pending ? "Un momento…" : "Apagar"}</button>
          </div>
        </>
      )}
      {!!a.off && !lleno && !caducado && (
        <button type="button" disabled={pending} onClick={cambiar} className={`${SECOND} mt-3`}>{pending ? "Un momento…" : "Volver a encender"}</button>
      )}
      {error && <p role="alert" className="mt-2 text-[16px] font-semibold text-[#b91c1c]">{error}</p>}
    </li>
  );
}
