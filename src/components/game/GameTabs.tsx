"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import Coin from "@/components/rewards/coins/Coin";
import { TEAMS, type TeamId } from "@/lib/game/vm-rules";

/** Las 3 secciones del juego (Objetivos vive en su propia pestaña arriba). */
const TABS = [
  { id: "jugar", name: "Jugar", href: "/juego", also: ["/juego/ataque", "/juego/defender", "/juego/como", "/juego/admin"] },
  { id: "equipo", name: "Mis personajes", href: "/juego/personajes", also: [] },
  { id: "tienda", name: "Tienda", href: "/juego/tienda", also: [] },
] as const;

const OBJ_PATHS = ["/juego/objetivos", "/juego/pasaporte", "/juego/retos", "/juego/temporada", "/logros"];
const isObjetivos = (path: string) => OBJ_PATHS.some((a) => path === a || path.startsWith(a + "/"));

const sectionOf = (path: string) =>
  isObjetivos(path)
    ? "objetivos"
    : (TABS.find((t) => path === t.href || t.also.some((a) => path === a || path.startsWith(a + "/")))?.id ?? (path.startsWith("/juego") ? "jugar" : null));

/** El submenú de Objetivos: cada parte de la página y las pantallas que cuelgan de ella. */
const OBJ_MENU = [
  { href: "/juego/objetivos", name: "Resumen" },
  { href: "/juego/objetivos/pasos", name: "Primeros pasos" },
  { href: "/juego/objetivos/misiones", name: "Misiones" },
  { href: "/juego/objetivos/cofre", name: "Cofre gratis" },
  { href: "/juego/objetivos/racha", name: "Racha" },
  { href: "/juego/objetivos/logros", name: "Logros" },
  { href: "/juego/pasaporte", name: "Pasaporte" },
  { href: "/juego/retos", name: "Puzles" },
  { href: "/juego/temporada", name: "Temporada" },
] as const;

/** El submenú de Objetivos: barra de píldoras estilo PS5. */
function ObjetivosMenu({ path }: { path: string }) {
  const nav = useRef<HTMLElement>(null);
  // En el móvil no caben todas: la barra se desplaza sola hasta la que está abierta
  useEffect(() => {
    const el = nav.current;
    const on = el?.querySelector<HTMLElement>("[aria-current]");
    if (el && on) el.scrollTo({ left: on.offsetLeft - (el.clientWidth - on.offsetWidth) / 2 });
  }, [path]);
  return (
    <nav ref={nav} data-tour-spot="obj-menu" className="relative inline-flex max-sm:hidden max-w-full items-center gap-1 overflow-x-auto [scrollbar-width:none] whitespace-nowrap rounded-full bg-white/[.06] p-1 ring-1 ring-white/10 backdrop-blur-md" aria-label="Objetivos">
      {OBJ_MENU.map((m) => (
        <Link
          key={m.href}
          href={m.href}
          aria-current={path === m.href ? "page" : undefined}
          className={`shrink-0 rounded-full px-4 py-2 text-[14px] font-medium transition max-sm:min-h-12 max-sm:content-center ${path === m.href ? "vm-white" : "text-white/65 hover:text-white"}`}
        >
          {m.name}
        </Link>
      ))}
    </nav>
  );
}

export default function GameTabs({ team, coins, streak, xp, claimable }: { team: TeamId | null; coins: number; streak: number; xp: number; claimable: boolean }) {
  const path = usePathname();
  const current = sectionOf(path);
  if (current === "objetivos") {
    return (
      <header className="mb-6 max-sm:mb-4">
        {/* En el móvil, las partes están en la lista del Resumen: aquí solo hace falta volver */}
        {path !== "/juego/objetivos" && (
          <Link href="/juego/objetivos" className="inline-flex min-h-12 items-center gap-2 rounded-full bg-white/10 px-5 text-[16px] font-semibold ring-1 ring-white/15 sm:hidden">
            <span aria-hidden>‹</span> Objetivos
          </Link>
        )}
        <ObjetivosMenu path={path} />
      </header>
    );
  }
  // En plena batalla (hay reloj), el móvil deja toda la pantalla para la pregunta y sus cuatro respuestas
  const battle = /^\/juego\/(ataque|defender)\//.test(path);
  return (
    <header className={`${battle ? "max-sm:hidden" : ""} mb-6 max-sm:mb-3 flex flex-wrap items-center justify-between gap-4 max-sm:gap-2.5`}>
      <nav data-tour-spot="juego-menu" className="flex max-w-full items-center gap-1 max-sm:w-full max-sm:gap-6 max-sm:rounded-none max-sm:bg-transparent max-sm:p-0 max-sm:ring-0 overflow-x-auto whitespace-nowrap rounded-full bg-white/[.06] p-1 ring-1 ring-white/10 [scrollbar-width:none]" aria-label="Juego">
        {TABS.map((t) => (
          <Link
            key={t.id}
            href={t.href}
            data-tour-sub={t.href}
            aria-current={current === t.id ? "page" : undefined}
            // En el móvil, pestañas de texto grandes (la abierta en blanco, las otras apagadas), sin cajas
            className={`relative flex items-center rounded-full px-4 py-2 text-[15px] font-medium transition max-sm:min-h-12 max-sm:px-0 max-sm:!text-[22px] max-sm:font-bold max-sm:tracking-[-0.02em] sm:px-5 ${current === t.id ? "vm-white max-sm:!bg-transparent max-sm:!text-white" : "text-white/70 hover:text-white max-sm:text-white/40"}`}
          >
            {t.id === "equipo" ? (
              <span>
                <span className="max-sm:hidden">Mis personajes</span>
                <span className="sm:hidden">Personajes</span>
              </span>
            ) : (
              t.name
            )}
          </Link>
        ))}
      </nav>
      {claimable && <span className="sr-only">Tienes un premio de objetivo por reclamar</span>}
      <div data-tour-spot="juego-datos" className="flex flex-wrap items-center gap-2 text-[15px] max-sm:-mt-1 max-sm:w-full max-sm:flex-nowrap max-sm:justify-start max-sm:gap-1 sm:gap-3">
        {team && (
          <span className="flex items-center gap-2 rounded-full bg-white/[.06] px-4 py-2 max-sm:min-h-12 max-sm:px-3 ring-1 ring-white/10 max-sm:bg-transparent max-sm:ring-0 max-sm:!text-[18px] max-sm:font-semibold">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: TEAMS[team].color, boxShadow: `0 0 12px ${TEAMS[team].color}` }} />
            <span className="max-sm:hidden">Equipo</span>
            <span className="max-[379px]:sr-only">{TEAMS[team].name}</span>
          </span>
        )}
        {/* Racha, Paúntos y monedas, siempre a la vista */}
        <Link
          href="/juego/objetivos/racha"
          title={streak ? `Racha de ${streak} ${streak === 1 ? "día" : "días"} seguidos` : "Haz una lección o juega cada día para empezar una racha"}
          className="flex items-center gap-1.5 rounded-full bg-white/[.06] px-3 py-2 max-sm:min-h-12 max-sm:px-2.5 tabular-nums sm:px-4 ring-1 ring-white/10 hover:bg-white/10 max-sm:bg-transparent max-sm:ring-0 max-sm:!text-[18px] max-sm:font-semibold"
        >
          <span className={streak ? "" : "grayscale"} aria-hidden>🔥</span> {streak}
          <span className="sr-only">días de racha</span>
        </Link>
        <Link
          href="/juego/pasaporte"
          title="Tus Paúntos: suben con cada lección, partida y día que entras"
          className="flex items-center gap-1.5 rounded-full bg-white/[.06] px-3 py-2 max-sm:min-h-12 max-sm:px-2.5 tabular-nums sm:px-4 ring-1 ring-white/10 hover:bg-white/10 max-sm:bg-transparent max-sm:ring-0 max-sm:!text-[18px] max-sm:font-semibold"
        >
          <span aria-hidden>⭐</span> {xp.toLocaleString("es-ES")}
          <span className="text-white/60 max-sm:sr-only">Paúntos</span>
        </Link>
        <Link
          href="/juego/tienda"
          title="Tus monedas: gástalas en la tienda"
          className="flex items-center gap-1.5 rounded-full bg-white/[.06] px-3 py-2 max-sm:min-h-12 max-sm:px-2.5 tabular-nums sm:px-4 ring-1 ring-white/10 hover:bg-white/10 max-sm:bg-transparent max-sm:ring-0 max-sm:!text-[18px] max-sm:font-semibold"
        >
          <Coin size={16} /> {coins.toLocaleString("es-ES")}
          <span className="sr-only">monedas</span>
        </Link>
      </div>
    </header>
  );
}
