"use client";

import { useEffect, useRef, type ReactNode } from "react";
import Bola, { type BolaName } from "@/components/ui/Bola";

/** El icono de cada apartado de las reglas. */
const ICONO: Record<string, BolaName> = {
  resumen: "b-aprender",
  equipos: "b-equipo",
  partida: "o-ataque",
  ataques: "batalla",
  libres: "b-mapa",
  retos: "o-escudo",
  continentes: "b-mapa",
  temporadas: "o-trofeo",
  monedas: "o-monedas",
  tienda: "b-tienda",
  sobres: "o-sobre",
  personajes: "b-equipo",
  habilidades: "o-sobre-oro",
  pasaporte: "pasaporte",
  pasos: "b-objetivos",
  racha: "o-racha",
  album: "album",
  mas: "o-lote",
};

/** Un apartado de las reglas, plegado (móvil y ordenador). Se abre al tocarlo o si el enlace apunta a él (#id). */
export default function Pliegue({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const look = () => {
      if (window.location.hash !== `#${id}` || !ref.current) return;
      ref.current.open = true;
      setTimeout(() => ref.current?.scrollIntoView({ block: "start" }), 60);
    };
    look();
    window.addEventListener("hashchange", look);
    return () => window.removeEventListener("hashchange", look);
  }, [id]);
  return (
    <details ref={ref} id={id} className="group scroll-mt-24 border-b last:border-b-0 border-[#14161f]/10">
      <summary className="flex min-h-[64px] cursor-pointer list-none items-center gap-3.5 py-2 text-[18px] font-medium text-[#14161f] [&::-webkit-details-marker]:hidden">
        <Bola name={ICONO[id] ?? "juego"} size={40} />
        <span className="min-w-0 flex-1 leading-snug">{title}</span>
        <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0 text-[#4a5163] transition-transform group-open:rotate-180" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="m6 9 6 6 6-6" />
        </svg>
      </summary>
      <div className="space-y-3 pb-6 pl-1 text-[16.5px] leading-relaxed text-[#14161f]">{children}</div>
    </details>
  );
}
