"use client";

import Link from "next/link";
import { useSchoolPath } from "@/lib/core/mirar";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import Bola from "@/components/ui/Bola";
import GameCapsule from "./GameCapsule";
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
    <nav ref={nav} data-tour-spot="obj-menu" data-obj-menu className="relative inline-flex max-sm:hidden max-w-full items-center gap-1 overflow-x-auto [scrollbar-width:none] whitespace-nowrap rounded-full bg-white/[.06] p-1 ring-1 ring-white/10 backdrop-blur-md" aria-label="Objetivos">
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

/** Móvil: título grande de cada pantalla del juego y a dónde lleva «‹». `null` = la pantalla ya trae su propio título (Objetivos, Cómo se juega…). */
function phoneScreen(path: string): { back: { href: string; name: string } | null; kicker?: string; title: string | null } {
  const juego = { href: "/juego", name: "Juego" };
  if (path === "/juego") return { back: null, title: "Juego" };
  if (path === "/juego/tienda") return { back: juego, kicker: "Una oferta cada día", title: "Tienda" };
  if (path === "/juego/personajes") return { back: juego, kicker: "Tus personajes", title: "Mi equipo" };
  // Objetivos y sus partes traen su propio título grande (ObjPage, en claro)
  if (path === "/juego/objetivos") return { back: juego, title: null };
  if (isObjetivos(path)) return { back: { href: "/juego/objetivos", name: "Objetivos" }, title: null };
  return { back: juego, title: null };
}

const noop = () => () => {};

/** Móvil (maqueta B · Switch): «‹», la cápsula de racha, monedas y Paúntos y el título grande de la pantalla.
 *  «‹» y la cápsula van DENTRO de la barra fija de arriba (junto a la campana y tu foto): una sola barra, quieta. */
function PhoneHeader({ path, team, coins, streak, xp }: { path: string; team: TeamId | null; coins: number; streak: number; xp: number }) {
  const s = phoneScreen(path);
  const slot = useSyncExternalStore(noop, () => document.getElementById("head-slot"), () => null);
  const bar = (
    <>
      {s.back && (
        <Link href={s.back.href} aria-label={`Volver a ${s.back.name}`} className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-[24px] max-[359px]:h-9 max-[359px]:w-9 font-semibold leading-none" style={{ background: "#fff", color: "#14161f" }}>
          <span aria-hidden className="-mt-0.5">‹</span>
        </Link>
      )}
      <GameCapsule streak={streak} coins={coins} xp={xp} small />
    </>
  );
  return (
    <>
      {slot ? createPortal(bar, slot) : <div className="mb-4 flex items-center gap-2 sm:hidden">{bar}</div>}
      {(s.title || !s.back) && (
        <header data-game-head className="mb-5 sm:hidden">
          <p className="text-[19px] font-medium text-white/65">{s.back ? s.kicker : team ? `Equipo ${TEAMS[team].name}` : "La vuelta al mundo"}</p>
          {s.title && <h1 className="text-[34px] font-extrabold leading-[1.15] tracking-[-0.02em]">{s.title}</h1>}
        </header>
      )}
    </>
  );
}

/** Ordenador (con data-pc): como el móvil, «‹», el título grande en dos líneas y la cápsula a la derecha. */
function DeskHeader({ path, team, coins, streak, xp }: { path: string; team: TeamId | null; coins: number; streak: number; xp: number }) {
  const s = phoneScreen(path);
  const title = s.title ?? (isObjetivos(path) ? "Objetivos" : null);
  if (!title) return null;
  return (
    <header data-desk-head className="pc-only mb-8 items-end justify-between gap-6">
      <div className="flex items-end gap-5">
        {s.back && (
          <Link href={s.back.href} aria-label={`Volver a ${s.back.name}`} className="mb-1.5 grid h-12 w-12 shrink-0 place-items-center rounded-full text-[28px] font-semibold leading-none" style={{ background: "#fff", color: "#14161f" }}>
            <span aria-hidden className="-mt-0.5">‹</span>
          </Link>
        )}
        <div>
          <p className="text-[24px] font-medium text-white/60">{s.back ? (s.kicker ?? s.back.name) : team ? `Equipo ${TEAMS[team].name}` : "La vuelta al mundo"}</p>
          <h1 className="text-[56px] font-extrabold leading-[1.05] tracking-[-0.025em]">{title}</h1>
        </div>
      </div>
      <GameCapsule streak={streak} coins={coins} xp={xp} className="mb-2 origin-right scale-110" />
    </header>
  );
}

export default function GameTabs({ team, coins, streak, xp, claimable }: { team: TeamId | null; coins: number; streak: number; xp: number; claimable: boolean }) {
  const path = useSchoolPath();
  const current = sectionOf(path);
  // En plena batalla (hay reloj), el móvil deja toda la pantalla para la pregunta y sus cuatro respuestas
  const battle = /^\/juego\/(ataque|defender)\//.test(path);
  const phone = !battle && (
    <>
      <PhoneHeader path={path} team={team} coins={coins} streak={streak} xp={xp} />
      <DeskHeader path={path} team={team} coins={coins} streak={streak} xp={xp} />
    </>
  );
  if (current === "objetivos") {
    return (
      <>
      {/* Objetivos y sus partes van EN CLARO de arriba abajo (Pau, 17-12-2026: «tres colores distintos; ponla clara»).
          Esta marca la leen los estilos de globals.css («Objetivos en claro»). */}
      <i data-game-claro hidden />
      {phone}
      <header className="mb-6 max-sm:mb-4 max-sm:hidden">
        {/* En el móvil, las partes están en la lista del Resumen: aquí solo hace falta volver */}
        {path !== "/juego/objetivos" && (
          <Link href="/juego/objetivos" className="-ml-1 inline-flex min-h-11 items-center gap-1.5 px-1 text-[16px] font-normal text-white/75 sm:hidden">
            <span aria-hidden>‹</span> Objetivos
          </Link>
        )}
        <ObjetivosMenu path={path} />
      </header>
      </>
    );
  }
  return (
    <>
    {phone}
    <header className={`pc-hide max-sm:hidden mb-6 max-sm:mb-4 flex flex-wrap items-center justify-between gap-4 max-sm:gap-1`}>
      <nav data-tour-spot="juego-menu" className="flex max-w-full items-center gap-1 max-sm:w-full max-sm:gap-0.5 max-sm:bg-white/[.07] max-sm:ring-0 overflow-x-auto whitespace-nowrap rounded-full bg-white/[.06] p-1 ring-1 ring-white/10 [scrollbar-width:none]" aria-label="Juego">
        {TABS.map((t) => (
          <Link
            key={t.id}
            href={t.href}
            data-tour-sub={t.href}
            aria-current={current === t.id ? "page" : undefined}
            // En el móvil, píldora segmentada como la app de PlayStation: la abierta rellena en gris, letra normal
            className={`relative flex items-center rounded-full px-4 py-2 text-[15px] font-medium max-sm:min-h-10 max-sm:flex-1 max-sm:justify-center max-sm:px-2 max-sm:!text-[15px] max-sm:font-normal sm:px-5 ${current === t.id ? "vm-white max-sm:!bg-white/[.18] max-sm:!text-white max-sm:!shadow-none" : "text-white/70 hover:text-white max-sm:text-white/60"}`}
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
      <div data-tour-spot="juego-datos" className="flex flex-wrap items-center gap-2 text-[15px] max-sm:w-full max-sm:flex-nowrap max-sm:justify-end max-sm:gap-0 max-sm:text-white/70 sm:gap-3">
        {team && (
          <span className="flex items-center gap-2 rounded-full bg-white/[.06] px-4 py-2 ring-1 ring-white/10 max-sm:hidden">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: TEAMS[team].color, boxShadow: `0 0 12px ${TEAMS[team].color}` }} />
            <span className="max-sm:hidden">Equipo</span>
            <span className="max-[379px]:sr-only">{TEAMS[team].name}</span>
          </span>
        )}
        {/* Racha, Paúntos y monedas, siempre a la vista */}
        <Link
          href="/juego/objetivos/racha"
          title={streak ? `Racha de ${streak} ${streak === 1 ? "día" : "días"} seguidos` : "Entra cada día en la escuela para empezar una racha"}
          className="flex items-center gap-1.5 rounded-full bg-white/[.06] px-3 py-2 max-sm:min-h-10 max-sm:gap-1 max-sm:px-2 tabular-nums sm:px-4 ring-1 ring-white/10 hover:bg-white/10 max-sm:bg-transparent max-sm:ring-0 max-sm:!text-[15px]"
        >
          <Bola name="o-racha" size={22} className={`-my-1 max-sm:!h-[20px] max-sm:!w-[20px] ${streak ? "" : "opacity-50 grayscale"}`} /> {streak}
          <span className="sr-only">días de racha</span>
        </Link>
        <Link
          href="/juego/pasaporte"
          title="Tus Paúntos: suben con cada lección, partida y día que entras"
          className="flex items-center gap-1.5 rounded-full bg-white/[.06] px-3 py-2 max-sm:min-h-10 max-sm:gap-1 max-sm:px-2 tabular-nums sm:px-4 ring-1 ring-white/10 hover:bg-white/10 max-sm:bg-transparent max-sm:ring-0 max-sm:!text-[15px]"
        >
          <Bola name="o-pauntos" size={22} className="-my-1 max-sm:!h-[20px] max-sm:!w-[20px]" /> {xp.toLocaleString("es-ES")}
          <span className="text-white/60 max-sm:sr-only">Paúntos</span>
        </Link>
        <Link
          href="/juego/tienda"
          title="Tus monedas: gástalas en la tienda"
          className="flex items-center gap-1.5 rounded-full bg-white/[.06] px-3 py-2 max-sm:min-h-10 max-sm:gap-1 max-sm:px-2 tabular-nums sm:px-4 ring-1 ring-white/10 hover:bg-white/10 max-sm:bg-transparent max-sm:ring-0 max-sm:!text-[15px]"
        >
          <Bola name="o-monedas" size={22} className="-my-1 max-sm:!h-[20px] max-sm:!w-[20px]" /> {coins.toLocaleString("es-ES")}
          <span className="sr-only">monedas</span>
        </Link>
      </div>
    </header>
    </>
  );
}
