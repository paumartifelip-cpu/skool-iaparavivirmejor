import { badgeLook, NAME_COLORS } from "@/lib/rewards/card-designs";

/** Nombre con su color e insignia del mercado (si los tiene). */
export default function UserName({ name, color, badge, className = "" }: { name: string; color?: string | null; badge?: string | null; className?: string }) {
  const c = color && Object.hasOwn(NAME_COLORS, color) ? NAME_COLORS[color].css : undefined;
  const b = badgeLook(badge);
  return (
    <span className={className}>
      <span style={c}>{name}</span>
      {b && (
        <span className="ml-1" title={b.name}>
          {b.emoji}
        </span>
      )}
    </span>
  );
}
