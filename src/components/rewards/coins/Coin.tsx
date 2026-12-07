import { COIN_SVG } from "@/lib/rewards/coin-svg";

/** Moneda de oro. Se alinea con el texto; `size` en píxeles (por defecto, el tamaño de la letra). */
export default function Coin({
  size,
  className = "",
}: {
  size?: number;
  className?: string;
}) {
  const s = size ? `${size}px` : "1em";
  return (
    <span
      className={`inline-block shrink-0 align-[-0.14em] ${className}`}
      style={{ width: s, height: s }}
      aria-label="monedas"
      role="img"
      dangerouslySetInnerHTML={{ __html: COIN_SVG }}
    />
  );
}
