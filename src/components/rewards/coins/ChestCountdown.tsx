"use client";

import { useEffect, useState } from "react";

/** Cuánto falta para abrir el cofre gratis («3 h 38 min»); baja solo y al llegar a 0 dice «¡Listo!». */
export default function ChestCountdown({ readyAt, serverNow }: { readyAt: string; serverNow: number }) {
  const [now, setNow] = useState(serverNow); // la misma hora en el servidor y en el navegador al pintar
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const s = Math.max(0, Math.floor((Date.parse(readyAt) - now) / 1000));
  if (!s) return <>¡Listo!</>;
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return <>{h ? `${h} h ${String(m).padStart(2, "0")} min` : `${m} min ${String(s % 60).padStart(2, "0")} s`}</>;
}
