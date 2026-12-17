"use client";

import { useState, useTransition } from "react";
import { logoutAction } from "@/lib/courses/actions";
import type { DeviceSession } from "@/lib/auth/auth";
import { closeDevice, closeOtherDevices } from "@/lib/auth/session-actions";
import { isActionFailure } from "@/lib/core/errors";

function ago(iso: string | null): string {
  if (!iso) return "hace tiempo";
  const min = Math.round((Date.now() - Date.parse(iso)) / 60_000);
  if (min < 60) return "hace un momento";
  const h = Math.round(min / 60);
  if (h < 24) return `hace ${h} ${h === 1 ? "hora" : "horas"}`;
  const d = Math.round(h / 24);
  if (d === 1) return "ayer";
  if (d < 30) return `hace ${d} días`;
  return new Date(iso).toLocaleDateString("es-ES", { day: "numeric", month: "long" });
}

/** Los primeros que se ven; el resto, al tocar «Ver los N aparatos». */
const SHOW = 4;

const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("es-ES", { day: "numeric", month: "long" }) : null);

/** Dónde tiene la sesión abierta: cada aparato con su último uso, y botones para cerrarla a distancia. */
export default function DevicesCard({ sessions }: { sessions: DeviceSession[] }) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [all, setAll] = useState(false);
  const [, start] = useTransition();
  const others = sessions.filter((s) => !s.current).length;

  function run(key: string, fn: () => Promise<unknown>) {
    setError(null);
    setBusy(key);
    start(async () => {
      try {
        const r = await fn();
        if (isActionFailure(r)) setError(r.actionError);
      } catch {
        setError("Se ha cortado la conexión. Vuelve a intentarlo.");
      } finally {
        setBusy(null);
      }
    });
  }

  const shown = all ? sessions : sessions.slice(0, SHOW);
  const pill = "inline-flex min-h-11 shrink-0 items-center rounded-full bg-[#f2f2f6] px-4 text-[15px] font-semibold text-ink hover:bg-[#e8e8ee] disabled:opacity-50";
  return (
    <div>
      <p className="text-[15px] leading-snug text-[#8e8e93]">Si ves un aparato que no es tuyo, ciérralo y cambia la contraseña.</p>
      <ul className="mt-2 divide-y divide-black/[.07]">
        {shown.map((s) => (
          <li key={s.id} className="flex items-center gap-3 py-3">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2 text-[16px] font-semibold text-ink">
                {s.device}
                {s.current && <span className="rounded-full bg-[#15803d] px-2.5 py-0.5 text-[13px] font-semibold text-white">Este</span>}
              </div>
              <div className="text-[15px] text-[#8e8e93]">
                {s.current ? "Ahora mismo" : `Último uso ${ago(s.last_used_at)}`}
                {day(s.created_at) && ` · entró el ${day(s.created_at)}`}
              </div>
            </div>
            {s.current ? (
              <form action={logoutAction}>
                <button className={pill}>Salir</button>
              </form>
            ) : (
              <button type="button" disabled={!!busy} onClick={() => run(s.id, () => closeDevice(s.id))} className={pill}>
                {busy === s.id ? "Cerrando…" : "Cerrar"}
              </button>
            )}
          </li>
        ))}
      </ul>
      {!all && sessions.length > SHOW && (
        <button type="button" onClick={() => setAll(true)} className="inline-flex min-h-11 items-center text-[16px] font-semibold text-ink-2 hover:underline">
          Ver los {sessions.length} aparatos
        </button>
      )}
      {others > 1 && (
        <button
          type="button"
          disabled={!!busy}
          onClick={() => run("all", () => closeOtherDevices())}
          className="mt-2 inline-flex min-h-12 w-full items-center justify-center rounded-full bg-[#fdecec] px-5 text-[16px] font-semibold text-[#b91c1c] hover:bg-[#fbdede] disabled:opacity-50"
        >
          {busy === "all" ? "Cerrando…" : `Cerrar en los otros ${others} aparatos`}
        </button>
      )}
      {error && <p className="mt-3 text-[15px] font-semibold text-[#b91c1c]">{error}</p>}
    </div>
  );
}
