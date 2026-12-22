"use client";

import Coin from "@/components/rewards/coins/Coin";
import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { fireworks, haptic, sounds } from "@/lib/core/fx";
import type { Celebration } from "@/lib/rewards/achievements";
import { ackCelebrations } from "@/lib/core/client-actions";
import { TIER } from "@/lib/rewards/tiers";
import Modal from "@/components/ui/Modal";
import { levelName } from "@/lib/rewards/levels";
import { EmojiIcon } from "@/components/ui/EmojiText";

const noop = () => () => {};
const COLORS = ["#f2b524", "#469c63", "#0071e3", "#9b3cf0", "#ff4d6d", "#ffd166"];

/** Celebra los logros nuevos y las subidas de rango, uno detrás de otro. */
export default function Celebrations({ items }: { items: Celebration[] }) {
  const [i, setI] = useState(0);
  // Solo en el navegador (la ventana se pinta sobre document.body).
  const mounted = useSyncExternalStore(noop, () => true, () => false);
  const current = items[i];
  const sig = current ? (current.type === "level" ? `lvl${current.level}` : current.code) : "";
  // Cada celebración suena y vibra al aparecer; los secretos, con su música misteriosa.
  useEffect(() => {
    if (!mounted || !current) return;
    const t = setTimeout(() => {
      if (current.type === "achievement" && current.secret) sounds.secret();
      else sounds.fanfare();
      haptic([20, 40, 30]);
      if (current.type === "level" || (current.type === "achievement" && (current.tier === "oro" || current.tier === "diamante"))) fireworks(4);
    }, 150);
    return () => clearTimeout(t);
    // Solo al cambiar de celebración (no en cada repintado).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mounted, sig]);
  if (!mounted || i >= items.length) return null;
  const c = items[i];
  const last = i === items.length - 1;
  function next() {
    if (last) ackCelebrations().catch(() => {});
    setI((x) => x + 1);
  }
  // La × (o tocar fuera) cierra todas las que quedan: con varios logros a la vez no hay que cerrarlos uno a uno.
  function closeAll() {
    ackCelebrations().catch(() => {});
    setI(items.length);
  }
  return (
    <Modal
      title={c.type === "level" ? "¡Has subido de nivel!" : c.secret ? "¡Has descubierto un secreto!" : "¡Logro desbloqueado!"}
      onClose={closeAll}
      guardKey={sig}
    >
      <div className="pointer-events-none fixed inset-0 z-[60] overflow-hidden">
        {Array.from({ length: 50 }, (_, k) => (
          <span
            key={`${i}-${k}`}
            className="confetti absolute top-[-20px] block h-3 w-2 rounded-sm"
            style={{
              left: `${(k * 37) % 100}%`,
              background: COLORS[k % COLORS.length],
              animationDelay: `${(k % 10) * 0.08}s`,
              animationDuration: `${2.2 + (k % 5) * 0.35}s`,
            }}
          />
        ))}
      </div>
      <div className="flex flex-col items-center py-2 text-center">
        {c.type === "achievement" ? (
          <>
            <div
              className="badge-pop grid h-28 w-28 place-items-center rounded-full text-6xl shadow-lg"
              style={{ background: TIER[c.tier].bg, boxShadow: `0 0 0 5px ${TIER[c.tier].ring}, 0 10px 30px rgba(0,0,0,.2)` }}
            >
              <EmojiIcon emoji={c.emoji} size={76} fallback="logros" />
            </div>
            {c.secret ? <div className="mt-5 text-xs font-bold uppercase tracking-widest text-mute">Logro secreto</div> : <div className="mt-5" />}
            <div className="text-2xl font-bold">{c.name}</div>
            <p className="mt-1 text-[15px] text-ink-2">{c.desc}</p>
            <div className="mt-3 rounded-full bg-[#fff6d6] px-4 py-1.5 text-[15px] font-bold text-[#8a5a00]">+{c.xp} <Coin /></div>
            {c.gift && <div className="mt-2 rounded-full bg-[#ede7ff] px-4 py-1.5 text-[15px] font-bold text-[#5b2be0]">Y además: {c.gift}</div>}
          </>
        ) : (
          <>
            <div className="badge-pop grid h-28 w-28 place-items-center rounded-full bg-[#0071e3] text-6xl font-bold text-white shadow-lg ring-8 ring-[#cfe0fd]">
              {c.level}
            </div>
            <div className="mt-5 text-2xl font-bold">¡Has subido al {levelName(c.level)}!</div>
            <p className="mt-1 text-[15px] text-ink-2">Tu premio te espera en tu pasaporte. Cuanto más alto, más monedas ganas en cada partida.</p>
          </>
        )}
        <div className="mt-6 flex gap-2">
          <Link href={c.type === "level" ? "/juego/pasaporte" : "/juego/objetivos/logros"} replace onClick={next} className="rounded-full border border-line px-4 py-2.5 text-[15px] hover:bg-page">
            {c.type === "level" ? "Recoger mi premio" : "Ver mis logros"}
          </Link>
          <button onClick={next} className="rounded-full bg-ink text-white px-5 py-2.5 text-[15px] font-semibold hover:bg-ink/85">
            {last ? "¡Genial!" : `Siguiente (${items.length - i - 1})`}
          </button>
        </div>
      </div>
    </Modal>
  );
}
