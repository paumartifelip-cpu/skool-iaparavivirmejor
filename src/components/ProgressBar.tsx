export default function ProgressBar({ pct }: { pct: number }) {
  const v = Math.max(0, Math.min(100, Math.round(pct)));
  return (
    <div className="relative h-[19px] w-full overflow-hidden rounded-full bg-line">
      {v > 0 && <div className="absolute inset-y-0 left-0 rounded-full bg-brand" style={{ width: `max(${v}%, 42px)` }} />}
      <span className={`absolute inset-y-0 left-3 flex items-center text-[12px] font-bold ${v > 0 ? "text-white" : "text-ink"}`}>
        {v}%
      </span>
    </div>
  );
}
