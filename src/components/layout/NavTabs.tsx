"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { canInstall, openInstall, useDevice } from "@/components/layout/InstallApp";
import Bola, { type BolaName } from "@/components/ui/Bola";

/** Pestañas principales de la barra superior. */
export const TABS = [
  { href: "/inicio", label: "Inicio", also: [] as string[] },
  { href: "/community", label: "Comunidad", also: [] },
  { href: "/classroom", label: "Cursos", also: [] },
  { href: "/album", label: "Álbum", also: [] },
  { href: "/juego", label: "Juego", also: ["/tienda"] },
  { href: "/juego/objetivos", label: "Objetivos", also: ["/juego/pasaporte", "/juego/retos", "/juego/temporada", "/logros"] },
  { href: "/calendar", label: "Calendario", also: [] },
  { href: "/members", label: "Miembros", also: ["/map"] },
];

/** La bola de pelo de cada pestaña (en el ordenador, delante del nombre; en el móvil, en el menú «Más»). */
export const TAB_BOLA: Record<string, BolaName> = {
  "/inicio": "inicio",
  "/community": "comunidad",
  "/classroom": "cursos",
  "/album": "album",
  "/juego": "juego",
  "/juego/objetivos": "objetivos",
  "/calendar": "calendario",
  "/members": "miembros",
};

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
  const pathname = usePathname();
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
            className={`flex items-center gap-1.5 whitespace-nowrap rounded-full py-1.5 pl-2 pr-3.5 font-medium ${
              active ? "bg-ink text-white" : "text-ink-2 hover:bg-black/[.05] hover:text-ink"
            }`}
          >
            <Bola name={TAB_BOLA[t.href]} size={20} className="-my-1" />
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

/**
 * En el móvil, la barra lleva 4 pestañas grandes y «Más», que abre el resto (en Master solo hay 5 y caben todas).
 * Con 8 pestañas la letra era tan pequeña que no se leía.
 */
export const MOBILE_MAIN = new Set(["/inicio", "/community", "/classroom", "/juego"]);

const MORE_ICON = ic(<><circle cx="5" cy="12" r="1.6" fill="currentColor" /><circle cx="12" cy="12" r="1.6" fill="currentColor" /><circle cx="19" cy="12" r="1.6" fill="currentColor" /></>);
const DOT = "absolute right-[calc(50%-17px)] top-1 h-2.5 w-2.5 rounded-full border-2 border-white bg-[#ff3b30]";

/** En el móvil: las pestañas en una barra fija abajo, como en una app, siempre a mano con el pulgar. */
export function BottomTabs({ dots = [], studyMode = false }: { dots?: string[]; studyMode?: boolean }) {
  const pathname = usePathname();
  const intent = useIntent();
  const device = useDevice();
  const [more, setMore] = useState(false);
  const tabs = TABS.filter((t) => (studyMode ? !GAME_TABS.has(t.href) : MOBILE_MAIN.has(t.href)));
  const rest = studyMode ? [] : TABS.filter((t) => !MOBILE_MAIN.has(t.href));
  const inRest = rest.some((t) => isActive(t, pathname));
  // Píldora BLANCA flotante, ligera (como Nintendo y PlayStation): la pestaña en la que estás lleva un cuadrado gris
  // detrás y la etiqueta en negrita; las demás, en gris. Iconos de línea y etiqueta pequeña.
  const item = (active: boolean) =>
    `relative flex min-h-[54px] min-w-0 flex-1 flex-col items-center justify-center gap-[3px] rounded-[20px] px-1 text-center tracking-[-0.01em] ${active ? "bg-black/[.06] font-semibold text-ink" : "font-medium text-[#6e6e73] active:bg-black/[.04]"}`;
  const label = "whitespace-nowrap [font-size:12px] leading-none";

  useEffect(() => {
    if (!more) return;
    const key = (e: KeyboardEvent) => e.key === "Escape" && setMore(false);
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [more]);

  return (
    <>
      {more && (
        <div className="fixed inset-0 z-[29] flex items-end bg-black/45 md:hidden" onClick={() => setMore(false)}>
          <div
            id="mas-apartados"
            role="dialog"
            aria-label="Más apartados"
            onClick={(e) => e.stopPropagation()}
            className="sheet-in max-h-[90dvh] w-full overflow-y-auto rounded-t-[28px] bg-[#fafafa] px-3 [&_svg]:[stroke-width:1.6] pb-[calc(env(safe-area-inset-bottom)+86px)] pt-3 text-ink"
          >
            {/* Como el menú de Gemini: sin cajas, un icono fino y una palabra, con aire entre filas */}
            <span className="mx-auto mb-2 block h-1 w-9 rounded-full bg-black/15" aria-hidden />
            <div className="grid">
              {rest.map((t) => {
                const active = isActive(t, pathname);
                return (
                  <Link
                    key={t.href}
                    href={t.href}
                    {...intent(t.href)}
                    onClick={() => setMore(false)}
                    aria-current={active ? "page" : undefined}
                    className={`relative flex min-h-[56px] items-center gap-4 rounded-[16px] px-3 ${active ? "bg-black/[.05]" : "active:bg-black/[.04]"}`}
                  >
                    <Bola name={TAB_BOLA[t.href]} size={32} className="-mx-1" />
                    <span className={`[font-size:17px] ${active ? "font-semibold" : ""}`}>{t.label}</span>
                    {dots.includes(t.href) && <span className="ml-auto mr-2 h-3 w-3 rounded-full bg-[#ff3b30]" aria-label="novedades" />}
                  </Link>
                );
              })}
            </div>
            <Link href="/perfil" onClick={() => setMore(false)} className="flex min-h-[56px] items-center rounded-[16px] px-3 [font-size:17px] active:bg-black/[.04]">
              {ic(<><circle cx="12" cy="8.5" r="4" /><path d="M4.5 20c1-3.8 4-5.5 7.5-5.5s6.5 1.7 7.5 5.5" /></>)}
              <span className="ml-4">Mi perfil</span>
            </Link>
            {canInstall(device) && (
              <button
                type="button"
                onClick={() => {
                  setMore(false);
                  openInstall();
                }}
                className="mt-4 flex min-h-[52px] w-full items-center justify-center rounded-full bg-[#0071e3] px-5 [font-size:17px] font-semibold text-white"
              >
                Instalar la app
              </button>
            )}
          </div>
        </div>
      )}
      {/* Sin desenfoque (en el móvil frena al desplazar): píldora blanca opaca que flota sobre la página */}
      <nav
        aria-label="Secciones"
        data-bottom-tabs
        className="pointer-events-none fixed inset-x-0 bottom-0 z-30 px-3 pb-[calc(env(safe-area-inset-bottom)+8px)] md:hidden"
      >
        <div className="pointer-events-auto mx-auto flex max-w-[520px] gap-0.5 rounded-[26px] [&_svg]:[stroke-width:1.7] bg-white p-1 ring-1 ring-black/[.06] shadow-[0_6px_24px_-6px_rgba(0,0,0,.18)]">
          {tabs.map((t) => {
            const active = isActive(t, pathname) && !more;
            return (
              <Link
                key={t.href}
                href={t.href}
                data-tour={t.href}
                {...intent(t.href)}
                onClick={() => setMore(false)}
                aria-current={active ? "page" : undefined}
                className={item(active)}
              >
                {ICONS[t.href]}
                <span className={label}>{t.label}</span>
                {dots.includes(t.href) && <span className={DOT} aria-label="novedades" />}
              </Link>
            );
          })}
          {rest.length > 0 && (
            <button type="button" data-tour-more onClick={() => setMore((x) => !x)} aria-expanded={more} aria-controls="mas-apartados" className={item(more || inRest)}>
              {MORE_ICON}
              <span className={label}>Más</span>
              {rest.some((t) => dots.includes(t.href)) && <span className={DOT} aria-label="novedades" />}
            </button>
          )}
        </div>
      </nav>
    </>
  );
}
