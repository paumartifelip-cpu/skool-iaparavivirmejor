"use client";

import { useEffect, useState } from "react";

/** La hora arriba a la derecha, como en la pantalla de inicio de una consola. */
export default function Clock() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    const tick = () => setNow(new Date());
    const t = setTimeout(tick, 0);
    const id = setInterval(tick, 15000);
    return () => {
      clearTimeout(t);
      clearInterval(id);
    };
  }, []);
  return <span className="text-[18px] font-medium tabular-nums text-[#0b1020]/70">{now ? now.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" }) : ""}</span>;
}
