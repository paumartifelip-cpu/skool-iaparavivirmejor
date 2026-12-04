import { BADGES, NAME_COLORS, TIERS, type Tier } from "@/lib/card-designs";

/** Nombre con su color e insignia del mercado (si los tiene). */
export default function UserName({ name, color, badge, className = "" }: { name: string; color?: string | null; badge?: string | null; className?: string }) {
  const c = color && Object.hasOwn(NAME_COLORS, color) ? NAME_COLORS[color].css : undefined;
  const b = badge && Object.hasOwn(BADGES, badge) ? BADGES[badge] : null;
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

/** La media de su carta de alumno, en pequeño, con el color de su categoría. */
export function MediaChip({ media, tier }: { media: number; tier: Tier }) {
  const t = TIERS[tier];
  return (
    <span
      title={`Carta de alumno: media ${media} (${t.name})`}
      className="inline-flex h-[20px] items-center rounded-[6px] px-1.5 text-[12px] font-black tabular-nums leading-none"
      style={{ background: t.bg, color: t.ink }}
    >
      {media}
    </span>
  );
}
