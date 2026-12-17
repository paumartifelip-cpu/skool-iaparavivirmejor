"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useOptimistic, useRef, useState, useTransition } from "react";
import { logoutAction } from "@/lib/courses/actions";
import { setStudyMode } from "@/lib/courses/view-actions";
import { restartTour } from "@/lib/community/tour-actions";
import type { User } from "@/lib/auth/auth";
import { setSound, soundOn, sounds } from "@/lib/core/fx";
import { FRAMES, type FrameId } from "@/lib/game/game-rules";
import { canInstall, openInstall, useDevice } from "@/components/layout/InstallApp";
import { initial } from "@/lib/core/initial";
import Bola from "@/components/ui/Bola";
import { ICONS, MENU_TABS, isActive } from "@/components/layout/NavTabs";

const GAME_PATHS = ["/juego", "/album", "/logros", "/tienda"];

export default function UserMenu({ user, frame, studyMode = false, dots = [] }: { user: User; frame?: string | null; studyMode?: boolean; dots?: string[] }) {
  const ring = studyMode ? undefined : FRAMES[(frame ?? "") as FrameId]?.ring;
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const device = useDevice();
  const [sound, setSoundState] = useState(() => (typeof window === "undefined" ? true : soundOn()));
  const [study, setStudy] = useOptimistic(studyMode);
  const [pending, startTransition] = useTransition();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const close = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  function toggleStudy() {
    const next = !study;
    startTransition(async () => {
      setStudy(next);
      await setStudyMode(next);
      setOpen(false);
      if (next && GAME_PATHS.some((p) => pathname === p || pathname.startsWith(p + "/"))) {
        router.push("/inicio");
      }
      router.refresh();
    });
  }

  // El puntito solo si hay algo nuevo en lo que no está en la barra de abajo (Álbum, Objetivos…)
  const fresh = !study && MENU_TABS.some((t) => dots.includes(t.href));
  const face = user.avatar ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={user.avatar} alt="" className="h-full w-full object-cover" />
  ) : (
    <span className="grid h-full w-full place-items-center font-medium max-sm:font-extrabold">{initial(user.name)}</span>
  );

  return (
    <div className="relative" ref={ref}>
      {/* Móvil: tu foto abre una página entera (/yo) con todo, no una ventanita (Pau, 17-12-2026: «en el móvil no tengo
          casi espacio; deberían venir más pantallas»). En el ordenador, el menú desplegable de siempre.
          data-tour-more: el recorrido ilumina la que se vea. */}
      <Link
        href="/yo"
        aria-label={fresh ? "Tú: hay novedades" : "Tú"}
        data-tour-more
        className="relative block h-11 w-11 rounded-full bg-[#f3d2b3] text-[19px] font-extrabold text-[#5a3418] shadow-[0_0_0_3px_#fff] sm:hidden [&>img]:rounded-full"
        style={ring ? { padding: 2.5, background: ring } : undefined}
      >
        {face}
        {fresh && <span aria-hidden className="absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full bg-[#ff6a1a] shadow-[0_0_0_2px_#fff]" />}
      </Link>
      <button
        onClick={() => setOpen((o) => !o)}
        aria-label="Tu menú"
        aria-expanded={open}
        data-tour-more
        className="relative block h-9 w-9 rounded-full bg-line max-sm:hidden [&>img]:rounded-full"
        style={ring ? { padding: 2.5, background: ring } : undefined}
      >
        {face}
        {fresh && <span aria-hidden className="absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full bg-[#ff7d2e] shadow-[0_0_0_2px_#fff] md:hidden" />}
      </button>
      {open && (
        <div className="absolute right-0 top-11 max-sm:top-[54px] z-30 w-56 rounded-2xl max-md:max-h-[calc(100dvh-170px)] max-md:w-[290px] max-md:overflow-y-auto border border-line bg-white text-ink py-2 max-sm:rounded-[22px] max-sm:border-black/[.06] max-sm:py-3 shadow-[0_16px_48px_rgba(0,0,0,.14)]">
          <div className="px-4 pb-2 text-sm">
            <div className="font-medium">{user.name}</div>
            <div className="truncate text-mute">{user.email}</div>
          </div>
          {/* Móvil: lo que no cabe en la barra de abajo (antes, «Más») */}
          {!study && (
            <div className="mb-1 border-b border-black/[.06] pb-1 md:hidden">
              {MENU_TABS.map((t) => (
                <Link
                  key={t.href}
                  href={t.href}
                  onClick={() => setOpen(false)}
                  aria-current={isActive(t, pathname) ? "page" : undefined}
                  className={`flex min-h-[52px] items-center gap-3.5 px-4 [font-size:17px] text-ink active:bg-black/[.04] ${isActive(t, pathname) ? "font-semibold" : ""} [&_svg]:text-[#ff7d2e] [&_svg]:[stroke-width:2.1]`}
                >
                  {ICONS[t.href]}
                  {t.label}
                </Link>
              ))}
            </div>
          )}
          <Link href="/perfil" onClick={() => setOpen(false)} className="block px-4 py-2 max-sm:py-3 text-[15px] hover:bg-page">
            Mi perfil
          </Link>
          <Link href="/suscripcion" onClick={() => setOpen(false)} className="block px-4 py-2 max-sm:py-3 text-[15px] hover:bg-page">
            Mi suscripción
          </Link>
          {!study && (
            <>
              {/* En el móvil están arriba, con Álbum, Objetivos, Calendario y Miembros */}
              <Link href="/juego/objetivos/logros" onClick={() => setOpen(false)} className="hidden items-center gap-2.5 px-4 py-1.5 text-[15px] hover:bg-page md:flex">
                <Bola name="o-trofeo" size={22} />
                Mis logros y racha
              </Link>
              <Link href="/album" onClick={() => setOpen(false)} className="hidden px-4 py-2 max-sm:py-3 text-[15px] hover:bg-page md:block">
                Mi álbum de cromos
              </Link>
            </>
          )}
          {canInstall(device) && (
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                openInstall();
              }}
              className="block w-full px-4 py-2 max-sm:py-3 text-left text-[15px] hover:bg-page"
            >
              <span className="max-sm:hidden">📲 </span>Instalar la app
            </button>
          )}
          <button
            type="button"
            onClick={() =>
              startTransition(async () => {
                await restartTour();
                setOpen(false);
                router.push("/inicio");
                router.refresh();
              })
            }
            className="block w-full px-4 py-2 max-sm:py-3 text-left text-[15px] hover:bg-page"
          >
            <span className="max-sm:hidden">🧭 </span>Ver el recorrido por la escuela
          </button>
          <Link href="/about" onClick={() => setOpen(false)} className="block px-4 py-2 max-sm:py-3 text-[15px] hover:bg-page">
            Acerca de la escuela
          </Link>
          {user.role === "admin" && (
            <Link href="/settings" onClick={() => setOpen(false)} className="block px-4 py-2 max-sm:py-3 text-[15px] hover:bg-page">
              Ajustes de la comunidad
            </Link>
          )}
          <button
            type="button"
            onClick={() => {
              setSound(!sound);
              setSoundState(!sound);
              if (!sound) sounds.pop();
            }}
            className="flex w-full items-center justify-between px-4 py-2 max-sm:py-3 text-left text-[15px] hover:bg-page"
          >
            Sonidos
            <span className={`relative h-[22px] w-[38px] rounded-full transition ${sound ? "bg-[#34c759]" : "bg-[#d1d1d6]"}`}>
              <span className={`absolute top-[2px] h-[18px] w-[18px] rounded-full bg-white shadow transition-all ${sound ? "left-[18px]" : "left-[2px]"}`} />
            </span>
          </button>
          {/* Cómo ver la escuela: Aventura (con juego) o Master (solo estudio) */}
          <div className="px-4 py-2">
            <div className="mb-1.5 text-[13px] text-mute">Cómo aprendes</div>
            <div className="grid grid-cols-2 rounded-full bg-page p-1 text-[14px] font-semibold">
              {([
                ["Aventura", false],
                ["Master", true],
              ] as const).map(([label, on]) => (
                <button
                  key={label}
                  type="button"
                  disabled={pending}
                  aria-pressed={study === on}
                  onClick={() => study !== on && toggleStudy()}
                  className={`rounded-full py-1.5 max-sm:min-h-12 transition disabled:opacity-60 ${study === on ? (on ? "bg-[#0b0a08] text-[#e9cf8f] shadow" : "bg-white text-ink shadow") : "text-mute hover:text-ink"}`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <form action={logoutAction}>
            <button className="w-full px-4 py-2 max-sm:py-3 text-left text-[15px] text-ink hover:bg-page">Cerrar sesión</button>
          </form>
        </div>
      )}
    </div>
  );
}
