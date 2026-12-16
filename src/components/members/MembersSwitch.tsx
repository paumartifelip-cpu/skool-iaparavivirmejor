import Link from "next/link";

/** Miembros: en lista o en el mapa. */
export default function MembersSwitch({ on }: { on: "list" | "map" }) {
  const pill = (active: boolean) =>
    `rounded-full px-4 py-1.5 max-sm:grid max-sm:min-h-12 max-sm:place-items-center max-sm:text-[18px] text-[14px] font-semibold transition ${active ? "bg-ink text-white" : "text-ink-2 hover:bg-black/[.05]"}`;
  return (
    <div className="inline-flex max-sm:grid max-sm:w-full max-sm:grid-cols-2 gap-1 rounded-full border border-line bg-white p-1">
      <Link href="/members" className={pill(on === "list")} aria-current={on === "list" ? "page" : undefined}>
        👥 Lista
      </Link>
      <Link href="/map" className={pill(on === "map")} aria-current={on === "map" ? "page" : undefined}>
        🗺️ Mapa
      </Link>
    </div>
  );
}
