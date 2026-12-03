/** Un dado con sus puntos (1–6). */
const PIPS: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

export default function Dice({ value, size = 84, className = "" }: { value: number; size?: number; className?: string }) {
  const dots = PIPS[value] ?? [];
  return (
    <div
      className={`grid shrink-0 grid-cols-3 grid-rows-3 rounded-[22%] bg-gradient-to-br from-white to-[#e9e6f5] shadow-[0_10px_24px_rgba(27,18,64,.35),inset_0_-4px_0_rgba(0,0,0,.08)] ${className}`}
      style={{ width: size, height: size, padding: size * 0.14 }}
      aria-label={`Dado: ${value}`}
    >
      {Array.from({ length: 9 }, (_, i) => (
        <span key={i} className="grid place-items-center">
          {dots.includes(i) && <span className="rounded-full bg-[#1b1240]" style={{ width: size * 0.16, height: size * 0.16 }} />}
        </span>
      ))}
    </div>
  );
}
