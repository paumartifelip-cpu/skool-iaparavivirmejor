"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/** La hora de la clase en el país de quien mira (solo si no es la de España). */
export default function LocalTime({ start, end }: { start: number; end: number }) {
  const tz = useSyncExternalStore(subscribe, () => Intl.DateTimeFormat().resolvedOptions().timeZone, () => "");
  if (!tz || tz === "Europe/Madrid") return null;
  const day = new Intl.DateTimeFormat("es-ES", { weekday: "long", day: "numeric", month: "long" }).format(start);
  const hm = (t: number) => new Intl.DateTimeFormat("es-ES", { hour: "2-digit", minute: "2-digit" }).format(t);
  return (
    <p className="mt-3 rounded-2xl bg-[#eef4ff] px-4 py-3 text-[18px] leading-snug text-[#14161f]">
      En tu país: <b>{day.charAt(0).toUpperCase() + day.slice(1)}</b>, de <b>{hm(start)}</b> a <b>{hm(end)}</b>
    </p>
  );
}
