import Link from "next/link";

/**
 * Miembros: en lista o en el mapa.
 * En el móvil son dos palabras grandes, sin caja: la elegida en negro y la otra en gris, como en las apps.
 */
export default function MembersSwitch({ on }: { on: "list" | "map" }) {
  const pill = (active: boolean) =>
    `rounded-full px-4 py-1.5 max-sm:flex max-sm:min-h-12 max-sm:items-center max-sm:bg-transparent max-sm:px-0 max-sm:!text-[28px] max-sm:font-bold max-sm:tracking-[-0.03em] text-[14px] font-semibold transition ${active ? "bg-ink text-white max-sm:text-ink" : "text-ink-2 hover:bg-black/[.05] max-sm:text-black/30"}`;
  return (
    <div className="inline-flex gap-1 rounded-full border border-line bg-white p-1 max-sm:flex max-sm:gap-5 max-sm:border-0 max-sm:bg-transparent max-sm:p-0">
      <Link href="/members" className={pill(on === "list")} aria-current={on === "list" ? "page" : undefined}>
        <span className="max-sm:hidden">👥 </span>Lista
      </Link>
      <Link href="/map" className={pill(on === "map")} aria-current={on === "map" ? "page" : undefined}>
        <span className="max-sm:hidden">🗺️ </span>Mapa
      </Link>
    </div>
  );
}
