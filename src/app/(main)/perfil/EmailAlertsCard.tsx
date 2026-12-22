"use client";

import { useOptimistic, useState, useTransition } from "react";
import { setEmailAlerts } from "@/lib/auth/session-actions";
import { Bolita, ICONS, ROW, Textos } from "./Piezas";

/** Solo 3 avisos útiles: 15 min antes del Lunes de Skool, cuando te responden en Comunidad o cuando te retan en el juego. */
export default function EmailAlertsCard({ enabled }: { enabled: boolean }) {
  const [on, setOn] = useOptimistic(enabled);
  const [failed, setFailed] = useState(false);
  const [pending, startTransition] = useTransition();

  function toggle() {
    const next = !on;
    startTransition(async () => {
      setOn(next);
      try {
        await setEmailAlerts(next);
        setFailed(false);
      } catch {
        setFailed(true); // el interruptor vuelve solo a como estaba
      }
    });
  }

  // Una fila de la lista «Avisos y seguridad», con el interruptor a la derecha (toda la fila se toca)
  return (
    <button type="button" role="switch" aria-checked={on} disabled={pending} onClick={toggle} className={`${ROW} hover:bg-black/[.02] active:bg-black/[.04] disabled:opacity-60`}>
      <Bolita>{ICONS.correo}</Bolita>
      <Textos title="Avisos por email" sub={failed ? "No se ha podido guardar. Vuelve a probar." : "Lunes de Skool, respuestas y retos"} />
      <span aria-hidden className={`relative h-[31px] w-[51px] shrink-0 rounded-full transition ${on ? "bg-[#34c759]" : "bg-[#e5e5ea]"}`}>
        <span className={`absolute top-[2px] h-[27px] w-[27px] rounded-full bg-white shadow transition-all ${on ? "left-[22px]" : "left-[2px]"}`} />
      </span>
    </button>
  );
}
