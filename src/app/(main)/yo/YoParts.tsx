"use client";

import { useRouter } from "next/navigation";
import { useOptimistic, useState, useTransition, type ReactNode } from "react";
import { setStudyMode } from "@/lib/courses/view-actions";
import { restartTour } from "@/lib/community/tour-actions";
import { setSound, soundOn, sounds } from "@/lib/core/fx";
import { canInstall, openInstall, useDevice } from "@/components/layout/InstallApp";
import { ROW, YO_ICONS } from "./Iconos";


/** «‹» para volver a donde estabas (si se entra directo, a Inicio). */
export function Volver() {
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={() => (window.history.length > 1 ? router.back() : router.push("/inicio"))}
      aria-label="Volver"
      className="-ml-2 grid h-12 w-12 place-items-center rounded-full text-[34px] font-light leading-none text-ink active:bg-black/[.05]"
    >
      <span className="-mt-1">‹</span>
    </button>
  );
}

export function InstalarFila() {
  const device = useDevice();
  if (!canInstall(device)) return null;
  return (
    <li>
      <button type="button" onClick={() => openInstall()} className={ROW}>
        {YO_ICONS.instalar}
        Instalar la app
      </button>
    </li>
  );
}

export function RecorridoFila() {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <li>
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            try {
              await restartTour();
            } catch {
              return alert("No hay conexión. Vuelve a probar en un momento.");
            }
            router.push("/inicio");
            router.refresh();
          })
        }
        className={`${ROW} disabled:opacity-60`}
      >
        {YO_ICONS.recorrido}
        Ver el recorrido por la escuela
      </button>
    </li>
  );
}

export function SonidosFila() {
  const [sound, setSoundState] = useState(() => (typeof window === "undefined" ? true : soundOn()));
  return (
    <li>
      <button
        type="button"
        role="switch"
        aria-checked={sound}
        onClick={() => {
          setSound(!sound);
          setSoundState(!sound);
          if (!sound) sounds.pop();
        }}
        className={ROW}
      >
        {YO_ICONS.sonidos}
        <span className="flex-1">Sonidos</span>
        <span className={`relative h-[31px] w-[51px] shrink-0 rounded-full transition ${sound ? "bg-[#34c759]" : "bg-[#e5e5ea]"}`}>
          <span className={`absolute top-[2px] h-[27px] w-[27px] rounded-full bg-white shadow transition-all ${sound ? "left-[22px]" : "left-[2px]"}`} />
        </span>
      </button>
    </li>
  );
}

/** Cómo ver la escuela: Aventura (con juego) o Master (solo estudio). Igual que en el menú del ordenador. */
export function AprendesFila({ studyMode }: { studyMode: boolean }) {
  const router = useRouter();
  const [study, setStudy] = useOptimistic(studyMode);
  const [pending, start] = useTransition();
  function pick(next: boolean) {
    if (study === next) return;
    start(async () => {
      setStudy(next);
      try {
        await setStudyMode(next);
      } catch {
        return alert("No hay conexión. Vuelve a probar en un momento.");
      }
      router.refresh();
    });
  }
  return (
    <li className="py-2">
      <div className="flex items-center gap-4 px-1 [font-size:17px] text-ink [&>svg]:text-[#3a3a3c]">
        {YO_ICONS.aprendes}
        Cómo aprendes
      </div>
      <div className="mt-2 grid grid-cols-2 rounded-full bg-[#f2f2f7] p-1 text-[16px] font-semibold">
        {([
          ["Aventura", false],
          ["Master", true],
        ] as const).map(([label, on]) => (
          <button
            key={label}
            type="button"
            disabled={pending}
            aria-pressed={study === on}
            onClick={() => pick(on)}
            className={`min-h-12 rounded-full transition disabled:opacity-60 ${study === on ? (on ? "bg-[#0b0a08] text-[#e9cf8f] shadow" : "bg-white text-ink shadow") : "text-mute"}`}
          >
            {label}
          </button>
        ))}
      </div>
    </li>
  );
}

export const Grupo = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="mt-7">
    <h2 className="mb-1 px-1 text-[14px] font-normal text-[#8e8e93]">{title}</h2>
    <ul>{children}</ul>
  </section>
);
