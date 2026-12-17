import Link from "next/link";

/**
 * Miembros: en lista o en el mapa.
 * En el móvil, una píldora segmentada a lo ancho (como en el iPhone y la PlayStation App): la elegida en blanco.
 */
export default function MembersSwitch({ on }: { on: "list" | "map" }) {
  const pill = (active: boolean) =>
    `rounded-full px-4 py-1.5 max-sm:flex max-sm:min-h-10 max-sm:flex-1 max-sm:items-center max-sm:justify-center max-sm:[font-size:15px] text-[14px] font-semibold transition ${active ? "bg-ink text-white max-sm:bg-white max-sm:text-ink max-sm:shadow-[0_1px_3px_rgba(0,0,0,.12)]" : "text-ink-2 hover:bg-black/[.05] max-sm:font-medium max-sm:hover:bg-transparent"}`;
  return (
    <div className="inline-flex gap-1 rounded-full border border-line bg-white p-1 max-sm:flex max-sm:w-full max-sm:gap-0 max-sm:border-0 max-sm:bg-black/[.06]">
      <Link href="/members" className={pill(on === "list")} aria-current={on === "list" ? "page" : undefined}>
        <span className="max-sm:hidden">👥 </span>Lista
      </Link>
      <Link href="/map" className={pill(on === "map")} aria-current={on === "map" ? "page" : undefined}>
        <span className="max-sm:hidden">🗺️ </span>Mapa
      </Link>
    </div>
  );
}
