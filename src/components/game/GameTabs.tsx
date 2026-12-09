"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import Coin from "@/components/rewards/coins/Coin";
import { TEAMS, type TeamId } from "@/lib/game/vm-rules";

/** Las 4 secciones del juego. Cada pantalla vive dentro de una (docs/juego-vuelta-al-mundo.md, 9.0). */
const TABS = [
  { id: "jugar", name: "Jugar", href: "/juego", also: ["/juego/ataque", "/juego/defender", "/juego/como", "/juego/admin"] },
  { id: "equipo", name: "Mis personajes", href: "/juego/personajes", also: [] },
  { id: "tienda", name: "Tienda", href: "/juego/tienda", also: ["/juego/ciudad"] },
  { id: "objetivos", name: "Objetivos", href: "/juego/objetivos", also: ["/juego/retos", "/juego/pasaporte", "/logros"] },
] as const;

const sectionOf = (path: string) =>
  TABS.find((t) => path === t.href || t.also.some((a) => path === a || path.startsWith(a + "/")))?.id ?? (path.startsWith("/juego") ? "jugar" : null);

/** El submenú de Objetivos: cada parte de la página y las pantallas que cuelgan de ella. */
const OBJ_MENU = [
  { href: "/juego/objetivos", name: "¿Qué hago ahora?" },
  { href: "/juego/objetivos#pasos", name: "Primeros pasos" },
  { href: "/juego/objetivos#misiones", name: "Misiones de hoy" },
  { href: "/juego/objetivos#cofre", name: "Cofre gratis" },
  { href: "/juego/objetivos#racha", name: "Racha" },
  { href: "/juego/objetivos#logros", name: "Logros" },
  { href: "/juego/pasaporte", name: "Pasaporte" },
  { href: "/juego/retos", name: "Puzles" },
] as const;

function ObjetivosMenu({ path }: { path: string }) {
  // El trozo de la página en el que estás (#pasos, #racha…), para marcarlo
  const [hash, setHash] = useState("");
  useEffect(() => {
    const read = () => setHash(window.location.hash);
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, [path]);
  const here = path + (path === "/juego/objetivos" ? hash : "");
  return (
    <nav className="-mx-1 flex w-full gap-1 overflow-x-auto whitespace-nowrap px-1" aria-label="Objetivos">
      {OBJ_MENU.map((m) => (
        <Link
          key={m.href}
          href={m.href}
          onClick={() => m.href.startsWith(path + "#") && setHash(m.href.slice(path.length))}
          className={`shrink-0 rounded-full px-4 py-2 text-[14px] font-medium transition ${here === m.href ? "bg-white/15 text-white ring-1 ring-white/25" : "text-white/65 hover:bg-white/10 hover:text-white"}`}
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
  return (
    <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
      <nav className="flex max-w-full items-center gap-1 overflow-x-auto whitespace-nowrap rounded-full bg-white/[.06] p-1 ring-1 ring-white/10" aria-label="Juego">
        {TABS.map((t) => (
          <Link
            key={t.id}
            href={t.href}
            className={`relative flex items-center rounded-full px-4 py-2 text-[15px] font-medium transition sm:px-5 ${current === t.id ? "vm-white" : "text-white/70 hover:text-white"}`}
          >
            {t.name}
            {t.id === "objetivos" && claimable && <span className="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full bg-[#ff453a] shadow-[0_0_10px_#ff453a]" aria-label="Premio por reclamar" />}
          </Link>
        ))}
      </nav>
      <div className="flex items-center gap-3 text-[15px]">
        {team && (
          <span className="flex items-center gap-2 rounded-full bg-white/[.06] px-4 py-2 ring-1 ring-white/10">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: TEAMS[team].color, boxShadow: `0 0 12px ${TEAMS[team].color}` }} />
            Equipo {TEAMS[team].name}
          </span>
        )}
        {/* Racha, Paúntos y monedas, siempre a la vista */}
        <Link
          href="/juego/objetivos#racha"
          title={streak ? `Racha de ${streak} ${streak === 1 ? "día" : "días"} seguidos` : "Haz una lección o juega cada día para empezar una racha"}
          className="flex items-center gap-1.5 rounded-full bg-white/[.06] px-4 py-2 tabular-nums ring-1 ring-white/10 hover:bg-white/10"
        >
          <span className={streak ? "" : "grayscale"} aria-hidden>🔥</span> {streak}
          <span className="sr-only">días de racha</span>
        </Link>
        <Link
          href="/juego/pasaporte"
          title="Tus Paúntos: suben con cada lección, partida y día que entras"
          className="flex items-center gap-1.5 rounded-full bg-white/[.06] px-4 py-2 tabular-nums ring-1 ring-white/10 hover:bg-white/10"
        >
          <span aria-hidden>⭐</span> {xp.toLocaleString("es-ES")}
          <span className="text-white/60">Paúntos</span>
        </Link>
        <Link
          href="/juego/tienda"
          title="Tus monedas: gástalas en la tienda"
          className="flex items-center gap-1.5 rounded-full bg-white/[.06] px-4 py-2 tabular-nums ring-1 ring-white/10 hover:bg-white/10"
        >
          <Coin size={16} /> {coins.toLocaleString("es-ES")}
          <span className="sr-only">monedas</span>
        </Link>
      </div>
      {current === "objetivos" && <ObjetivosMenu path={path} />}
    </header>
  );
}
