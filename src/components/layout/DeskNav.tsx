"use client";

import Link from "next/link";
import { useSchoolPath } from "@/lib/core/mirar";
import type { ReactNode } from "react";
import { GAME_TABS, ICONS, isActive } from "@/components/layout/NavTabs";
import { TABS } from "@/components/layout/tabs";

/*
 * El ordenador, como el móvil (Pau, 17-12-2026): una barra fija a la izquierda con los 4 apartados grandes y su icono
 * (el abierto, en naranja) y, debajo, lo demás en pequeño. En el juego se vuelve azul noche, como el resto de la pantalla.
 */

const ic = (d: ReactNode) => (
  <svg viewBox="0 0 24 24" className="h-[22px] w-[22px] shrink-0" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    {d}
  </svg>
);
const MAIN_ICONS: Record<string, ReactNode> = {
  "/inicio": ic(<path d="M4 10.4 12 3.9l8 6.5V19a1.5 1.5 0 0 1-1.5 1.5H15v-5.2a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v5.2H5.5A1.5 1.5 0 0 1 4 19Z" />),
  "/classroom": ic(<><path d="M12 6.4C10 4.9 7.2 4.3 3.4 4.5v13.7c3.8-.2 6.6.4 8.6 1.9 2-1.5 4.8-2.1 8.6-1.9V4.5C16.8 4.3 14 4.9 12 6.4Z" /><path d="M12 6.4v13.4" /></>),
  "/juego": ic(<><path d="M7.2 6.5h9.6a4.6 4.6 0 0 1 4.5 3.8l.9 4.9a2.8 2.8 0 0 1-4.9 2.3L15.6 15H8.4l-1.7 2.5a2.8 2.8 0 0 1-4.9-2.3l.9-4.9a4.6 4.6 0 0 1 4.5-3.8Z" /><path d="M8 9.6v3.4M6.3 11.3h3.4" /></>),
  "/community": ic(<path d="M12 4c4.7 0 8.5 3.1 8.5 7s-3.8 7-8.5 7c-.9 0-1.8-.1-2.6-.3L4.5 20l1.2-3.8C4.3 14.9 3.5 13 3.5 11c0-3.9 3.8-7 8.5-7Z" />),
};
const MAIN = [
  { href: "/inicio", label: "Inicio" },
  { href: "/classroom", label: "Cursos" },
  { href: "/juego", label: "Juego" },
  { href: "/community", label: "Comunidad" },
];
const MAIN_STUDY = [MAIN[0], MAIN[1], MAIN[3]];
const tabOf = (href: string) => TABS.find((t) => t.href === href)!;

/** Barra fija a la izquierda (desde 768 px). Arriba los 4 apartados; debajo, lo demás en pequeño.
 *  Entre 768 y 1199 px se estrecha a solo iconos (con el nombre de los 4 grandes debajo) para dejar sitio a la página. */
export function DeskSide({ studyMode = false, name, avatar }: { studyMode?: boolean; name: string; avatar: string | null }) {
  const path = useSchoolPath();
  const rest = TABS.filter((t) => !MAIN.some((m) => m.href === t.href) && !(studyMode && GAME_TABS.has(t.href)));
  return (
    <aside aria-label="Menú" className="desk-side fixed inset-y-0 left-0 z-20 hidden w-[var(--desk-side)] flex-col overflow-y-auto px-4 pb-6 pt-5 [scrollbar-width:none] md:flex">
      <Link href="/inicio" className="flex h-12 items-center gap-2.5 px-2">
        {avatar && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={avatar} alt="" className="h-9 w-9 rounded-[11px] object-cover" />
        )}
        <span className="desk-label text-[16px] font-bold leading-tight tracking-[-0.01em]">{name}</span>
      </Link>
      <nav aria-label="Apartados" className="mt-7 flex flex-col gap-1">
        {(studyMode ? MAIN_STUDY : MAIN).map((t) => {
          const on = isActive(tabOf(t.href), path);
          return (
            <Link key={t.href} href={t.href} data-tour={t.href} aria-current={on ? "page" : undefined} title={t.label} className={`desk-tab desk-tab-main flex h-[52px] items-center gap-3.5 rounded-[16px] px-4 text-[17px] font-semibold ${on ? "desk-tab-on" : ""}`}>
              {MAIN_ICONS[t.href]}
              <span className="desk-label">{t.label}</span>
            </Link>
          );
        })}
      </nav>
      <p className="desk-side-sub desk-more mt-8 px-4 text-[14px] font-medium">Más</p>
      <nav aria-label="Más" className="mt-1 flex flex-col">
        {rest.map((t) => {
          const on = isActive(t, path);
          return (
            <Link key={t.href} href={t.href} data-tour={t.href} aria-current={on ? "page" : undefined} title={t.label} className={`desk-tab flex h-11 items-center gap-3.5 rounded-[14px] px-4 text-[15px] font-medium ${on ? "desk-tab-on" : ""}`}>
              <span className="opacity-70">{ICONS[t.href]}</span>
              <span className="desk-label">{t.label}</span>
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
