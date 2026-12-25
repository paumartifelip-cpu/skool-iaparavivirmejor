"use client";

import Link, { useLinkStatus } from "next/link";
import { useState, type ReactNode } from "react";
import { useSchoolPath } from "@/lib/core/mirar";

import { MENU_TABS, MOBILE_MAIN, TABS } from "@/components/layout/tabs";

export { MENU_TABS, MOBILE_MAIN, TABS };

const OBJ_PATHS = ["/juego/objetivos", "/juego/pasaporte", "/juego/retos", "/juego/temporada", "/logros"];
const inObjetivos = (pathname: string) => OBJ_PATHS.some((p) => pathname === p || pathname.startsWith(p + "/"));

/**
 * Al pasar el ratón (o poner el dedo) sobre una pestaña, la web empieza a cargarla entera: al hacer clic ya está casi lista.
 * Solo la pestaña que vas a tocar, no todas, para no cargar la base de datos con páginas que no vas a ver.
 */
function useIntent() {
  const [intent, setIntent] = useState<string | null>(null);
  const on = (href: string) => ({
    prefetch: intent === href ? true : null,
    onMouseEnter: () => setIntent(href),
    onTouchStart: () => setIntent(href),
    onFocus: () => setIntent(href),
  });
  return on;
}

export const isActive = (t: (typeof TABS)[number], pathname: string) => {
  if (t.href === "/juego" && inObjetivos(pathname)) return false;
  return [t.href, ...t.also].some((h) => pathname === h || pathname.startsWith(h + "/"));
};

export const GAME_TABS = new Set(["/album", "/juego", "/juego/objetivos"]);

export default function NavTabs({ dots = [], studyMode = false }: { dots?: string[]; studyMode?: boolean }) {
  const pathname = useSchoolPath();
  const intent = useIntent();
  const tabs = studyMode ? TABS.filter((t) => !GAME_TABS.has(t.href)) : TABS;
  return (
    <nav className="mx-auto hidden max-w-[1120px] gap-1 md:flex overflow-x-auto px-4 pb-2.5 text-[14px] [scrollbar-width:none]">
      {tabs.map((t) => {
        const active = isActive(t, pathname);
        return (
          <Link
            key={t.href}
            href={t.href}
            data-tour={t.href}
            {...intent(t.href)}
            aria-current={active ? "page" : undefined}
            className={`whitespace-nowrap rounded-full px-3.5 py-1.5 font-medium ${
              active ? "bg-ink text-white" : "text-ink-2 hover:bg-black/[.05] hover:text-ink"
            }`}
          >
            {/* Sin bolitas: a 20 px no se distinguían y parecían todas iguales (Pau, 17-12-2026) */}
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

const ic = (d: ReactNode) => (
  <svg viewBox="0 0 24 24" className="h-[24px] w-[24px]" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    {d}
  </svg>
);
export const ICONS: Record<string, ReactNode> = {
  "/inicio": ic(<><path d="M3.5 11 12 4l8.5 7" /><path d="M6 9.5V20h12V9.5" /><path d="M10 20v-5.5h4V20" /></>),
  "/community": ic(<path d="M4 5h16v11H9l-5 4z" />),
  "/classroom": ic(<><path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H11v16H5.5A1.5 1.5 0 0 1 4 18.5z" /><path d="M13 4h5.5A1.5 1.5 0 0 1 20 5.5v13a1.5 1.5 0 0 1-1.5 1.5H13z" /></>),
  "/album": ic(<><rect x="4" y="3" width="11" height="15" rx="2" /><path d="M18 6.5 20 7a1.5 1.5 0 0 1 1 1.8l-2.7 10.6a1.5 1.5 0 0 1-1.8 1.1L10 19" /></>),
  "/juego": ic(<><rect x="2.5" y="7" width="19" height="11" rx="5.5" /><path d="M7.5 10.5v4M5.5 12.5h4" /><circle cx="15.5" cy="11.5" r=".9" fill="currentColor" /><circle cx="17.5" cy="13.8" r=".9" fill="currentColor" /></>),
  "/juego/objetivos": ic(<><circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="4.5" /><circle cx="12" cy="12" r="1.3" fill="currentColor" /></>),
  "/calendar": ic(<><rect x="3.5" y="5" width="17" height="15" rx="3" /><path d="M3.5 10h17M8 3v4M16 3v4" /></>),
  "/members": ic(<><circle cx="9" cy="8.5" r="3.5" /><path d="M2.5 19.5c.8-3.4 3.4-5 6.5-5s5.7 1.6 6.5 5" /><path d="M16 5.2a3.3 3.3 0 0 1 0 6.5M18 14.6c1.8.6 3 2.2 3.5 4.9" /></>),
};

/** El orden de la barra de abajo (como en la maqueta de Pau: Inicio, Cursos, Juego, Comunidad). */
const BAR_ORDER = ["/inicio", "/classroom", "/juego", "/community", "/calendar", "/members"];

/**
 * Iconos de la barra de abajo, como los del iPhone: de línea fina en gris y, el de la pestaña en la que estás,
 * relleno (los detalles de dentro, en blanco). Casa, libro abierto, mando y bocadillo: se entienden sin palabra.
 */
const bar = (on: boolean, d: ReactNode) => (
  <svg viewBox="0 0 24 24" className="h-[26px] w-[26px] shrink-0" fill="none" stroke="currentColor" strokeWidth={on ? 2 : 1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    {d}
  </svg>
);
const fill = (on: boolean) => (on ? "currentColor" : "none");
const inner = (on: boolean) => (on ? "#fff" : "currentColor");
const BAR_ICONS: Record<string, (on: boolean) => ReactNode> = {
  "/inicio": (on) => bar(on, <><path d="M4 10.4 12 3.9l8 6.5V19a1.5 1.5 0 0 1-1.5 1.5H15v-5.2a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v5.2H5.5A1.5 1.5 0 0 1 4 19Z" fill={fill(on)} /></>),
  "/classroom": (on) => bar(on, <><path d="M12 6.4C10 4.9 7.2 4.3 3.4 4.5v13.7c3.8-.2 6.6.4 8.6 1.9 2-1.5 4.8-2.1 8.6-1.9V4.5C16.8 4.3 14 4.9 12 6.4Z" fill={fill(on)} /><path d="M12 6.4v13.4" stroke={inner(on)} strokeWidth={1.6} /></>),
  "/juego": (on) => bar(on, <><path d="M7.2 6.5h9.6a4.6 4.6 0 0 1 4.5 3.8l.9 4.9a2.8 2.8 0 0 1-4.9 2.3L15.6 15H8.4l-1.7 2.5a2.8 2.8 0 0 1-4.9-2.3l.9-4.9a4.6 4.6 0 0 1 4.5-3.8Z" fill={fill(on)} /><path d="M8 9.6v3.4M6.3 11.3h3.4" stroke={inner(on)} strokeWidth={1.7} /><circle cx="15.6" cy="10.3" r="1.05" fill={inner(on)} stroke="none" /><circle cx="17.6" cy="12.4" r="1.05" fill={inner(on)} stroke="none" /></>),
  "/community": (on) => bar(on, <path d="M12 4c4.7 0 8.5 3.1 8.5 7s-3.8 7-8.5 7c-.9 0-1.8-.1-2.6-.3L4.5 20l1.2-3.8C4.3 14.9 3.5 13 3.5 11c0-3.9 3.8-7 8.5-7Z" fill={fill(on)} />),
  "/calendar": (on) => bar(on, <><rect x="3.5" y="5" width="17" height="15" rx="3" fill={fill(on)} /><path d="M3.5 10h17" stroke={inner(on)} /><path d="M8 3v4M16 3v4" /></>),
  "/members": (on) => bar(on, <><circle cx="9" cy="8.5" r="3.5" fill={fill(on)} /><path d="M2.5 19.5c.8-3.4 3.4-5 6.5-5s5.7 1.6 6.5 5" fill={fill(on)} /><path d="M16 5.2a3.3 3.3 0 0 1 0 6.5M18 14.6c1.8.6 3 2.2 3.5 4.9" /></>),
};

/**
 * En el móvil: barra de pestañas como la del iPhone. Blanca de borde a borde, pegada abajo, con una línea finísima
 * arriba y sin sombra (también en el juego, como en la app de PlayStation). Iconos grises sin palabra; el de la
 * pestaña en la que estás, en naranja y con su nombre debajo (Pau, 17-12-2026: «la línea tan negra y ovalada no
 * me acaba de gustar; ¿cómo quedaría en blanco, mucho más minimalista?»).
 * Mide 56 px más la zona del gesto del iPhone: lo que flota encima se pone a `bottom: calc(env(safe-area-inset-bottom) + 56px + margen)`.
 */
export function BottomTabs({ dots = [], studyMode = false }: { dots?: string[]; studyMode?: boolean }) {
  const pathname = useSchoolPath();
  const intent = useIntent();
  const tabs = TABS.filter((t) => (studyMode ? !GAME_TABS.has(t.href) : MOBILE_MAIN.has(t.href))).sort(
    (a, b) => BAR_ORDER.indexOf(a.href) - BAR_ORDER.indexOf(b.href),
  );
  return (
    <nav
      aria-label="Secciones"
      data-bottom-tabs
      className="fixed inset-x-0 bottom-0 z-30 border-t border-[#e5e5ea] bg-white pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <div className="mx-auto flex h-[56px] max-w-[560px] items-stretch">
        {tabs.map((t) => {
          const active = isActive(t, pathname);
          return (
            <Link
              key={t.href}
              href={t.href}
              data-tour={t.href}
              {...intent(t.href)}
              aria-current={active ? "page" : undefined}
              aria-label={active ? undefined : t.label}
              className="relative flex min-w-0 flex-1 [-webkit-tap-highlight-color:transparent]"
            >
              <TabFace href={t.href} label={t.label} active={active} dot={dots.includes(t.href)} />
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

/**
 * Lo de dentro de cada pestaña. Al tocarla se enciende al momento (naranja y con su nombre), sin esperar a que
 * llegue la página: con red lenta pasaban 300–900 ms sin que nada cambiara y se volvía a tocar.
 */
function TabFace({ href, label, active, dot }: { href: string; label: string; active: boolean; dot: boolean }) {
  const { pending } = useLinkStatus();
  const on = active || pending;
  return (
    <span className={`flex w-full flex-col items-center justify-center gap-[3px] pt-0.5 ${on ? "text-[#ff6a1a]" : "text-[#8e8e93] active:text-[#636366]"}`}>
      <span className="relative">
        {(BAR_ICONS[href] ?? (() => ICONS[href]))(on)}
        {dot && <span className="absolute -right-1 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-[#ff3b30]" aria-label="novedades" />}
      </span>
      {/* El sitio de la palabra está siempre: al cambiar de pestaña, nada salta */}
      <span className="h-[13px] whitespace-nowrap text-[11.5px] font-semibold leading-[13px] tracking-[-0.01em]">{on ? label : ""}</span>
    </span>
  );
}
