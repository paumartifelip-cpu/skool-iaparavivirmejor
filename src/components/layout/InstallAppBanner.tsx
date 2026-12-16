"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

const DISMISS_KEY = "pwa_install_dismissed_v1";

/**
 * Aviso discreto solo en móvil para añadir la escuela a la pantalla de inicio como app.
 * No aparece si ya está instalada en modo standalone, si el alumno lo cerró, ni en el Inicio (taparía el botón principal).
 */
export default function InstallAppBanner() {
  const onHome = usePathname() === "/inicio";
  const [prompt, setPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [ios, setIos] = useState(false);
  const [dismissed, setDismissed] = useState(true);

  useEffect(() => {
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone);
    if (standalone) return;
    try {
      if (localStorage.getItem(DISMISS_KEY) === "1") return;
    } catch {
      return;
    }
    const isIos = /iPhone|iPad|iPod/i.test(navigator.userAgent) && !/CriOS|FxiOS/i.test(navigator.userAgent);
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setPrompt(e as BeforeInstallPromptEvent);
      setDismissed(false);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    if (isIos) {
      queueMicrotask(() => {
        setIos(true);
        setDismissed(false);
      });
    }
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  if (onHome || dismissed || (!prompt && !ios)) return null;

  function close() {
    setDismissed(true);
    try {
      localStorage.setItem(DISMISS_KEY, "1");
    } catch {
      // ignore
    }
  }

  async function install() {
    if (!prompt) return;
    await prompt.prompt();
    const { outcome } = await prompt.userChoice;
    if (outcome === "accepted") close();
    setPrompt(null);
  }

  return (
    <div
      role="region"
      aria-label="Instalar aplicación"
      className="fixed inset-x-3 bottom-[74px] z-20 flex items-center gap-3 rounded-2xl border border-black/[.08] bg-white/95 px-3.5 py-2.5 text-[13px] text-ink shadow-[0_8px_28px_rgba(0,0,0,.12)] backdrop-blur-md md:hidden"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/apple-icon.png" alt="" className="h-9 w-9 shrink-0 rounded-xl" />
      <div className="min-w-0 flex-1 leading-snug">
        <p className="font-semibold">Entra como una app</p>
        <p className="text-[12px] text-mute">
          {prompt ? "Añádela a tu pantalla de inicio en un toque." : "Pulsa Compartir y luego «Añadir a pantalla de inicio»."}
        </p>
      </div>
      {prompt && (
        <button
          type="button"
          onClick={install}
          className="shrink-0 rounded-full bg-ink px-3.5 py-1.5 text-[12px] font-semibold text-white"
        >
          Instalar
        </button>
      )}
      <button
        type="button"
        onClick={close}
        aria-label="Cerrar aviso"
        className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-mute hover:bg-black/[.05]"
      >
        ✕
      </button>
    </div>
  );
}
