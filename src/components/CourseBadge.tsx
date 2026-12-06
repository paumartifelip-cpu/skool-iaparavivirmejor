import { badgeOf } from "@/lib/courses/course-badge";

/** Etiqueta del curso encima de su portada (Nuevo, Popular…). Si no tiene, no pinta nada. */
export default function CourseBadge({ badge, className = "left-2 top-2" }: { badge: string | null | undefined; className?: string }) {
  const b = badgeOf(badge);
  if (!b) return null;
  return (
    <span
      className={`pointer-events-none absolute z-[2] rounded-full px-2.5 py-1 text-[11px] font-bold shadow-[0_4px_14px_-4px_rgba(0,0,0,.4)] ${className}`}
      style={{ background: b.bg, color: b.fg }}
    >
      {b.emoji} {b.label}
    </span>
  );
}
