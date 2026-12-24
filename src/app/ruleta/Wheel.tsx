/** Colores que se distinguen también con daltonismo: se alternan claros y oscuros y van separados por una línea blanca. */
const COLORS = [
  ["#2853b0", "#ffffff"],
  ["#f7d150", "#14161f"],
  ["#cf5a2a", "#ffffff"],
  ["#5db8ea", "#0b2540"],
] as const;

const at = (deg: number, r: number) => {
  const a = ((deg - 90) * Math.PI) / 180;
  return `${(100 + r * Math.cos(a)).toFixed(2)} ${(100 + r * Math.sin(a)).toFixed(2)}`;
};

/** La ruleta dibujada. El trozo 0 empieza arriba y siguen en el sentido del reloj. */
export default function Wheel({ labels, angle, ms, gold, onStop }: { labels: string[]; angle: number; ms: number; gold: boolean; onStop: () => void }) {
  const step = 360 / labels.length;
  return (
    <div className="relative mx-auto aspect-square w-full max-w-[min(340px,46svh)] lg:max-w-[min(440px,52svh)]">
      {/* Recortada en redondo: al girar, las esquinas del dibujo ensanchaban la página en el móvil */}
      <div className="h-full w-full overflow-hidden rounded-full">
      <svg
        viewBox="0 0 200 200"
        aria-hidden
        className="h-full w-full"
        style={{ transform: `rotate(${angle}deg)`, transition: ms ? `transform ${ms}ms cubic-bezier(.12,.75,.1,1)` : "none" }}
        onTransitionEnd={onStop}
      >
        <circle cx="100" cy="100" r="99" fill={gold ? "#f7d150" : "#14161f"} />
        {labels.map((t, i) => {
          const [bg, ink] = COLORS[i % COLORS.length];
          const mid = i * step + step / 2;
          return (
            <g key={i}>
              <path d={`M100 100 L${at(i * step, 91)} A91 91 0 0 1 ${at((i + 1) * step, 91)} Z`} fill={bg} stroke="#fff" strokeWidth="1.5" />
              <text
                transform={t === "?" ? `rotate(${mid} 100 100) translate(100 40)` : `rotate(${mid - 90} 100 100) translate(184 100)`}
                textAnchor={t === "?" ? "middle" : "end"}
                dominantBaseline="middle"
                fill={ink}
                fontSize={t === "?" ? 26 : t.length > 14 ? 8 : 10}
                fontWeight="700"
              >
                {t}
              </text>
            </g>
          );
        })}
        <circle cx="100" cy="100" r="17" fill="#fff" />
      </svg>
      </div>
      {/* La flecha: fija arriba, señala el premio */}
      <svg viewBox="0 0 40 46" aria-hidden className="absolute -top-3 left-1/2 w-9 -translate-x-1/2">
        <path d="M4 3h32L20 43z" fill="#14161f" stroke="#fff" strokeWidth="4" strokeLinejoin="round" />
      </svg>
    </div>
  );
}
