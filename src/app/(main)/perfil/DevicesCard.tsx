"use client";

import { useState, useTransition } from "react";
import { logoutAction } from "@/lib/courses/actions";
import type { DeviceSession } from "@/lib/auth/auth";
import { closeDevice, closeOtherDevices } from "@/lib/auth/session-actions";
import { isActionFailure } from "@/lib/core/errors";

const icon = (d: string) => (/iPad|tablet/.test(d) ? "📲" : /iPhone|Android/.test(d) ? "📱" : "💻");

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

const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("es-ES", { day: "numeric", month: "long" }) : null);

/** Dónde tiene la sesión abierta: cada aparato con su último uso, y botones para cerrarla a distancia. */
export default function DevicesCard({ sessions }: { sessions: DeviceSession[] }) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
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

  return (
    <section className="rounded-2xl border border-line bg-white p-6 max-sm:p-4">
      <h2 className="text-lg font-bold max-sm:hidden">Dónde tienes la sesión abierta</h2>
      <p className="mt-1 text-[14px] text-mute max-sm:hidden">
        Si entras a menudo, no hace falta volver a poner la contraseña. Si ves un aparato que no es tuyo, ciérralo y cambia la contraseña.
      </p>
      <ul className="mt-4 divide-y divide-line">
        {sessions.map((s) => (
          <li key={s.id} className="flex items-center gap-3 py-3">
            <span aria-hidden className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-page text-[20px]">
              {icon(s.device)}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2 text-[15px] font-medium">
                {s.device}
                {s.current && <span className="rounded-full bg-[#e8f7ee] px-2 py-0.5 text-[12px] font-semibold text-[#15803d]">Este dispositivo</span>}
              </div>
              <div className="text-[13px] text-mute max-sm:text-[17px]">
                {s.current ? "Ahora mismo" : `Último uso ${ago(s.last_used_at)}`}
                {day(s.created_at) && ` · entró el ${day(s.created_at)}`}
              </div>
            </div>
            {s.current ? (
              <form action={logoutAction}>
                <button className="shrink-0 rounded-full border border-line px-3.5 py-1.5 max-sm:min-h-12 text-[14px] hover:bg-page">Salir</button>
              </form>
            ) : (
              <button
                type="button"
                disabled={!!busy}
                onClick={() => run(s.id, () => closeDevice(s.id))}
                className="shrink-0 rounded-full border border-line px-3.5 py-1.5 max-sm:min-h-12 text-[14px] hover:bg-page disabled:opacity-50"
              >
                {busy === s.id ? "Cerrando…" : "Cerrar"}
              </button>
            )}
          </li>
        ))}
      </ul>
      {others > 1 && (
        <button
          type="button"
          disabled={!!busy}
          onClick={() => run("all", () => closeOtherDevices())}
          className="mt-3 max-sm:min-h-12 text-[14px] font-medium text-badge hover:underline disabled:opacity-50"
        >
          {busy === "all" ? "Cerrando…" : `Cerrar en los otros ${others} dispositivos`}
        </button>
      )}
      {error && <p className="mt-3 text-[14px] text-badge">{error}</p>}
    </section>
  );
}
