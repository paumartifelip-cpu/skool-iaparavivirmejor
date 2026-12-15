/** Moneda de oro (el dibujo está una sola vez, en globals.css: en «Logros» salen más de cien). Se alinea con el texto; `size` en píxeles (por defecto, el tamaño de la letra). */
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
      className={`coin inline-block shrink-0 align-[-0.14em] ${className}`}
      style={{ width: s, height: s }}
      aria-label="monedas"
      role="img"
    />
  );
}
