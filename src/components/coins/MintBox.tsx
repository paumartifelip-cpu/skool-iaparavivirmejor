"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import Coin from "@/components/coins/Coin";
import { collectCoins } from "@/lib/client-actions";
import { burst, haptic, sounds } from "@/lib/fx";

/** Lo que producen tus cromos: se acumula en directo y se recoge con un toque (el almacén se llena en 24 h). */
export default function MintBox({
  serverNow,
  perDay,
  since,
  capHours,
  cards,
}: {
  serverNow: number;
  perDay: number;
  since: string;
  capHours: number;
  cards: number;
}) {
  const router = useRouter();
  const [from, setFrom] = useState(() => Date.parse(since));
  const [now, setNow] = useState(serverNow); // la misma hora en el servidor y en el navegador al pintar
  const [pending, start] = useTransition();
  const btn = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const hours = Math.min(capHours, Math.max(0, (now - from) / 36e5));
  const stored = (perDay * hours) / 24;
  const full = hours >= capHours;
  const pct = (hours / capHours) * 100;

  function collect() {
    start(async () => {
      try {
        const r = await collectCoins();
        sounds.coins();
        haptic([20, 30, 40]);
        if (btn.current) burst(btn.current, { emoji: ["coin"], count: Math.min(24, 6 + r.coins), spread: 110, size: 10 });
        setFrom(Date.now());
        router.refresh();
      } catch (e) {
        alert((e as Error).message);
      }
    });
  }

  if (!cards) {
    return (
      <section className="rounded-2xl border border-line bg-white p-6">
        <h2 className="text-[20px] font-bold">⛏️ Tus cromos producen monedas</h2>
        <p className="mt-1 text-ink-2">
          Cada cromo que consigues produce monedas todos los días. Termina tu primer curso y empezará a funcionar.
        </p>
      </section>
    );
  }

  return (
    <section className="rounded-2xl border border-[#cfe9d8] bg-gradient-to-br from-[#effaf3] to-[#e3f6ff] p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-[20px] font-bold">⛏️ Tus cromos producen monedas</h2>
          <p className="text-[15px] text-ink-2">
            Tus {cards} cromos producen <b>{String(perDay).replace(".", ",")}</b> <Coin /> al día. Producen más los de plata y oro, los de
            más nivel, los holográficos y los que forman{" "}
            <Link href="/juego/familias" className="text-[#0071e3] hover:underline">
              familia
            </Link>
            .{" "}
            <Link href="/album" className="text-[#0071e3] hover:underline">
              Súbelos de nivel
            </Link>
            .
          </p>
          <div className="mt-3 h-2.5 w-full max-w-[420px] overflow-hidden rounded-full bg-white">
            <div
              className={`h-full rounded-full transition-all ${full ? "bg-[#e8590c]" : "bg-[#2f9e44]"}`}
              style={{ width: `${Math.max(2, pct)}%` }}
            />
          </div>
          <p className={`mt-1 text-[13px] ${full ? "font-bold text-[#e8590c]" : "text-mute"}`}>
            {full ? "¡El almacén está lleno! Recoge tus monedas o dejarán de acumularse." : `El almacén se llena en ${capHours} h: vuelve cada día.`}
          </p>
        </div>
        <button
          ref={btn}
          onClick={collect}
          disabled={pending || stored < 1}
          className="flex items-center gap-2 rounded-2xl bg-[#2f9e44] px-5 py-3 text-[18px] font-extrabold text-white shadow-[0_8px_20px_rgba(47,158,68,.35)] transition hover:brightness-110 disabled:opacity-50"
        >
          Recoger <span className="tabular-nums">{stored.toFixed(stored < 10 ? 1 : 0)}</span> <Coin size={22} />
        </button>
      </div>
    </section>
  );
}
