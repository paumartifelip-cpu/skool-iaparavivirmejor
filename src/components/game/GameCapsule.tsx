import Link from "next/link";
import Bola from "@/components/ui/Bola";
import { OBJ } from "./objetos";

/**
 * Móvil: la cápsula del juego con racha, monedas y Paúntos (maqueta B · Switch).
 * Cada número lleva su objeto (la llama, la moneda, la estrella), nunca la bola de pelo: Pau, 17-12-2026.
 */
export default function GameCapsule({ streak, coins, xp, className = "" }: { streak: number; coins: number; xp: number; className?: string }) {
  const item = "flex h-full items-center gap-0.5 px-1 tabular-nums";
  return (
    <div
      className={`inline-flex h-[42px] shrink-0 items-center gap-1.5 rounded-full pl-1 pr-3 text-[16px] font-bold leading-none text-white ${className}`}
      style={{ background: "rgba(255,255,255,.12)", boxShadow: "inset 0 0 0 1px rgba(255,255,255,.16)" }}
    >
      <Link href="/juego/objetivos/racha" className={item} aria-label={`Racha: ${streak} ${streak === 1 ? "día" : "días"}`}>
        <Bola name={OBJ.racha} size={32} className={streak ? "" : "opacity-50 grayscale"} />
        <span aria-hidden>{streak}</span>
      </Link>
      <Link href="/juego/tienda" className={item} aria-label={`${coins.toLocaleString("es-ES")} monedas`}>
        <Bola name={OBJ.monedas} size={32} />
        <span aria-hidden>{coins.toLocaleString("es-ES")}</span>
      </Link>
      <Link href="/juego/pasaporte" className={item} aria-label={`${xp.toLocaleString("es-ES")} Paúntos`}>
        <Bola name={OBJ.pauntos} size={32} />
        <span aria-hidden>{xp.toLocaleString("es-ES")}</span>
      </Link>
    </div>
  );
}
