"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export const TABS = [
  { href: "/community", label: "Comunidad" },
  { href: "/classroom", label: "Cursos" },
  { href: "/album", label: "Álbum" },
  { href: "/juego", label: "Juego" },
  { href: "/tienda", label: "Tienda" },
  { href: "/calendar", label: "Calendario" },
  { href: "/members", label: "Miembros" },
  { href: "/map", label: "Mapa" },
  { href: "/leaderboards", label: "Clasificación" },
  { href: "/about", label: "Acerca de" },
];

export default function NavTabs({ dots = [] }: { dots?: string[] }) {
  const pathname = usePathname();
  return (
    <nav className="mx-auto flex max-w-[1120px] gap-1 overflow-x-auto px-4 pb-2.5 text-[14px] [scrollbar-width:none]">
      {TABS.map((t) => {
        const active = pathname === t.href || pathname.startsWith(t.href + "/");
        return (
          <Link
            key={t.href}
            href={t.href}
            aria-current={active ? "page" : undefined}
            className={`whitespace-nowrap rounded-full px-3.5 py-1.5 font-medium ${
              active ? "bg-ink text-white" : "text-ink-2 hover:bg-black/[.05] hover:text-ink"
            }`}
          >
            {t.label}
            {dots.includes(t.href) && (
              <span className="ml-1.5 inline-block h-2 w-2 -translate-y-[1px] rounded-full bg-[#ff3b30] align-middle" aria-label="novedades" />
            )}
          </Link>
        );
      })}
    </nav>
  );
}
