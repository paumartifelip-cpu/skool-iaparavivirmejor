import Link from "next/link";
import Bola from "@/components/ui/Bola";
import { OBJ } from "./objetos";

/**
 * Móvil: la cápsula del juego con racha, monedas y Paúntos (maqueta B · Switch).
 * Cada número lleva su objeto (la llama, la moneda, la estrella), nunca la bola de pelo: Pau, 17-12-2026.
 */
export default function GameCapsule({ streak, coins, xp, className = "", small = false }: { streak: number; coins: number; xp: number; className?: string; small?: boolean }) {
  // «small»: dentro de la barra de arriba, junto a la campana y tu foto (en móviles estrechos, aún más justa)
  const item = `flex h-full items-center gap-0.5 tabular-nums ${small ? "px-0.5" : "px-1"}`;
  const ico = small ? 26 : 32;
  const icoCls = small ? "max-[359px]:!h-[21px] max-[359px]:!w-[21px]" : "";
  // En la barra de arriba del móvil, las cifras grandes en corto («191 mil»): con 6 cifras tapaba la campana en 320 px
  const num = (n: number) => (small && n >= 10000 ? new Intl.NumberFormat("es-ES", { notation: "compact", maximumFractionDigits: 0 }).format(n) : n.toLocaleString("es-ES"));
  return (
    <div
      data-capsule
      className={`inline-flex shrink-0 items-center rounded-full pl-1 font-bold ${small ? "h-[38px] gap-0.5 pr-2.5 text-[15px] max-[370px]:text-[14px] max-[359px]:h-[34px] max-[359px]:gap-0 max-[359px]:pr-1.5 max-[359px]:text-[13px]" : "h-[42px] gap-1.5 pr-3 text-[16px]"} leading-none text-white ${className}`}
      style={{ background: "rgba(255,255,255,.12)", boxShadow: "inset 0 0 0 1px rgba(255,255,255,.16)" }}
    >
      <Link href="/juego/objetivos/racha" className={item} aria-label={`Racha: ${streak} ${streak === 1 ? "día" : "días"}`}>
        <Bola name={OBJ.racha} size={ico} className={`${icoCls} ${streak ? "" : "opacity-50 grayscale"}`} />
        <span aria-hidden>{streak}</span>
      </Link>
      <Link href="/juego/tienda" data-coin-target className={item} aria-label={`${coins.toLocaleString("es-ES")} monedas`}>
        <Bola name={OBJ.monedas} size={ico} className={icoCls} />
        <span aria-hidden data-coin-count>{num(coins)}</span>
      </Link>
      {/* Con la letra del teléfono muy grande (menos de 300 px) no cabía y tu foto lo tapaba: los Paúntos siguen en tu pasaporte.
          Con muchas monedas, igual por debajo de 360 px (en 320 la cápsula tapaba la campana). */}
      <Link href="/juego/pasaporte" className={`${item} ${small ? (coins >= 1000 ? "max-[359px]:hidden" : "max-[300px]:hidden") : ""}`} aria-label={`${xp.toLocaleString("es-ES")} Paúntos`}>
        <Bola name={OBJ.pauntos} size={ico} className={icoCls} />
        <span aria-hidden>{num(xp)}</span>
      </Link>
    </div>
  );
}
