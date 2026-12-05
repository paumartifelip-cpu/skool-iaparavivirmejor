"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

/** Cuenta atrás hasta el estreno de un curso. Al llegar a cero, recarga la página para abrirlo. */
export default function Countdown({ iso }: { iso: string }) {
  const router = useRouter();
  const end = Date.parse(iso);
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => {
      const t = Date.now();
      setNow(t);
      if (t >= end) router.refresh();
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [end, router]);
  if (now === null || Number.isNaN(end)) return <div className="h-[76px]" />;
  const left = Math.max(0, end - now);
  const parts = [
    [Math.floor(left / 864e5), "días"],
    [Math.floor(left / 36e5) % 24, "horas"],
    [Math.floor(left / 6e4) % 60, "min"],
    [Math.floor(left / 1e3) % 60, "seg"],
  ] as const;
  return (
    <div className="mt-5 flex justify-center gap-2">
      {parts.map(([n, l]) => (
        <div key={l} className="w-[68px] rounded-[16px] bg-ink py-2.5 text-white">
          <div className="text-[26px] font-semibold tabular-nums leading-none">{String(n).padStart(2, "0")}</div>
          <div className="mt-1 text-[11px] uppercase tracking-[.12em] text-white/55">{l}</div>
        </div>
      ))}
    </div>
  );
}
