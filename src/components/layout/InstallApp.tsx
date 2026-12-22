"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { sounds } from "@/lib/core/fx";
import { useBackClose } from "@/lib/core/use-back-close";

/**
 * La escuela como app en el móvil (PWA): un aviso discreto y una hoja que explica cómo ponerla en la pantalla de inicio,
 * con los pasos de cada móvil. La hoja también se abre desde «Más» y desde el menú de la foto, siempre que no esté instalada.
 */

type InstallPrompt = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};
declare global {
  interface Window {
    /** Lo guarda el script de layout.tsx: Android lo ofrece a veces antes de que cargue la página. */
    __instalar?: InstallPrompt;
  }
}

type Device = "instalada" | "ordenador" | "dentro-de-otra-app" | "iphone-safari" | "iphone-otro" | "android-boton" | "android-menu";

const OPEN = "abrir-instalar";
const LATER_KEY = "pwa_install_later_v2";
const LATER_DAYS = 14;
const PLACES = new Set(["/community", "/classroom", "/calendar", "/members"]);

export const openInstall = () => window.dispatchEvent(new Event(OPEN));

const subscribe = (cb: () => void) => {
  const events = ["instalable", "appinstalled"];
  events.forEach((e) => window.addEventListener(e, cb));
  return () => events.forEach((e) => window.removeEventListener(e, cb));
};

function readDevice(): Device {
  const nav = navigator as Navigator & { standalone?: boolean };
  if (window.matchMedia("(display-mode: standalone)").matches || nav.standalone) return "instalada";
  const ua = nav.userAgent;
  const ios = /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && nav.maxTouchPoints > 1);
  const android = /Android/i.test(ua);
  if (!ios && !android) return "ordenador";
  if (/Instagram|FBAN|FBAV|FB_IAB|TikTok|musical_ly|Line\/|LinkedInApp|GSA\/|; wv\)/i.test(ua)) return "dentro-de-otra-app";
  if (ios) return /CriOS|FxiOS|EdgiOS|OPiOS|DuckDuckGo/i.test(ua) ? "iphone-otro" : "iphone-safari";
  return window.__instalar ? "android-boton" : "android-menu";
}

/** En qué móvil está y si ya la tiene instalada (en el servidor no se sabe: «ordenador», que no enseña nada). */
export const useDevice = () => useSyncExternalStore<Device>(subscribe, readDevice, () => "ordenador");

/** Si se le puede ofrecer instalarla. */
export const canInstall = (d: Device) => d !== "instalada" && d !== "ordenador";

const ShareIcon = () => (
  <svg viewBox="0 0 24 24" className="inline h-[1.35em] w-[1.35em] align-[-0.3em] text-[#0071e3]" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M12 15V3.5M8 7l4-4 4 4M7 10.5H5.5v10h13v-10H17" />
  </svg>
);
const PlusIcon = () => (
  <svg viewBox="0 0 24 24" className="inline h-[1.35em] w-[1.35em] align-[-0.3em] text-[#0071e3]" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden>
    <rect x="4" y="4" width="16" height="16" rx="4" />
    <path d="M12 8.5v7M8.5 12h7" />
  </svg>
);

const IPHONE_END = [
  <>
    Baja un poco y toca <b>Añadir a pantalla de inicio</b> <PlusIcon />
  </>,
  <>
    Toca <b>Añadir</b>, arriba a la derecha. ¡Ya está!
  </>,
];

const STEPS: Partial<Record<Device, ReactNode[]>> = {
  "iphone-safari": [
    <>
      Toca <b>Compartir</b> <ShareIcon />, abajo. Si no lo ves, toca antes los tres puntos <b>···</b>
    </>,
    ...IPHONE_END,
  ],
  "iphone-otro": [
    <>
      Toca <b>Compartir</b> <ShareIcon />, arriba, al lado de la dirección
    </>,
    ...IPHONE_END,
  ],
  "android-menu": [
    <>
      Toca los tres puntos <b>⋮</b>, arriba a la derecha
    </>,
    <>
      Toca <b>Añadir a pantalla de inicio</b> o <b>Instalar aplicación</b>
    </>,
    <>
      Toca <b>Instalar</b>. ¡Ya está!
    </>,
  ],
};

async function askAndroid() {
  const p = window.__instalar;
  if (!p) return false;
  await p.prompt();
  const { outcome } = await p.userChoice;
  // Android solo deja usarlo una vez: si dice que no, quedan los pasos del menú
  window.__instalar = undefined;
  window.dispatchEvent(new Event("instalable"));
  return outcome === "accepted";
}

export default function InstallApp({ quiet = false }: { quiet?: boolean }) {
  const pathname = usePathname();
  const device = useDevice();
  const [later, setLater] = useState(true);
  const [open, setOpen] = useState(false);
  useBackClose(open, () => setOpen(false)); // «atrás» de Android cierra la hoja, no la página de detrás
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => {
      try {
        setLater(Date.now() - Number(localStorage.getItem(LATER_KEY) ?? 0) < LATER_DAYS * 864e5);
      } catch {}
    }, 0);
    const show = () => setOpen(true);
    window.addEventListener(OPEN, show);
    return () => {
      clearTimeout(t);
      window.removeEventListener(OPEN, show);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [open]);

  if (!canInstall(device)) return null;

  function notNow() {
    setLater(true);
    setOpen(false);
    try {
      localStorage.setItem(LATER_KEY, String(Date.now()));
    } catch {}
  }

  async function install() {
    sounds.select();
    if (device !== "android-boton") return setOpen(true);
    if (await askAndroid()) notNow();
  }

  const steps = STEPS[device];
  return (
    <>
      {/* Solo en las portadas donde no estorba: ni en Inicio (taparía el botón principal), ni estudiando, ni jugando */}
      {PLACES.has(pathname) && !later && !quiet && !open && (
        <div
          role="region"
          aria-label="Instalar la app"
          className="fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+70px)] z-20 flex items-center gap-3 rounded-[22px] bg-white p-3 text-ink shadow-[0_12px_40px_-8px_rgba(0,0,0,.35)] ring-1 ring-black/[.06] md:hidden"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/app/logo-192.png" alt="" className="h-12 w-12 shrink-0 rounded-[13px]" />
          <p className="min-w-0 flex-1 text-[14px] font-semibold leading-tight">Instala la app de la escuela</p>
          <button type="button" onClick={install} className="min-h-11 shrink-0 rounded-full bg-[#0071e3] px-4 text-[14px] font-semibold text-white">
            Instalar
          </button>
          <button type="button" onClick={notNow} aria-label="Ahora no" className="-ml-1 grid h-11 w-8 shrink-0 place-items-center text-[18px] text-mute">
            ✕
          </button>
        </div>
      )}

      {open && (
        <div className="fixed inset-0 z-[70] flex items-end bg-black/45 md:items-center md:justify-center" onClick={() => setOpen(false)}>
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Instalar la app"
            onClick={(e) => e.stopPropagation()}
            className="sheet-in max-h-[92dvh] w-full overflow-y-auto rounded-t-[30px] bg-white px-6 pb-[calc(env(safe-area-inset-bottom)+24px)] pt-6 text-ink md:max-w-[440px] md:rounded-[30px]"
          >
            <div className="flex items-center gap-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/app/logo-192.png" alt="" className="h-[68px] w-[68px] shrink-0 rounded-[17px] shadow-[0_8px_24px_-8px_rgba(0,0,0,.4)]" />
              <h2 className="text-[26px] font-bold leading-tight">La escuela en tu móvil</h2>
            </div>
            <p className="mt-4 text-[16px] leading-snug text-ink-2">Se abre desde tu pantalla de inicio, a pantalla completa. Es gratis y casi no ocupa.</p>

            {device === "android-boton" && (
              <button type="button" onClick={install} className="mt-6 min-h-14 w-full rounded-full bg-[#0071e3] text-[17px] font-semibold text-white">
                Instalar la app
              </button>
            )}
            {device === "dentro-de-otra-app" && (
              <div className="mt-5">
                <p className="text-[16px] leading-snug">
                  Estás dentro de otra app. Copia el enlace y ábrelo en <b>Safari</b> (iPhone) o en <b>Chrome</b> (Android): allí podrás instalarla.
                </p>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(`${location.origin}/inicio`);
                      setCopied(true);
                    } catch {}
                  }}
                  className="mt-5 min-h-14 w-full rounded-full bg-[#0071e3] text-[17px] font-semibold text-white"
                >
                  {copied ? "✓ Enlace copiado" : "Copiar el enlace"}
                </button>
              </div>
            )}
            {steps && (
              <ol className="mt-5 space-y-3">
                {steps.map((s, i) => (
                  <li key={i} className="flex items-center gap-4 rounded-[20px] bg-page px-4 py-4">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#0071e3] text-[17px] font-bold text-white">{i + 1}</span>
                    <span className="text-[16px] leading-snug">{s}</span>
                  </li>
                ))}
              </ol>
            )}
            <p className="mt-4 text-[14px] leading-snug text-mute">La primera vez quizá te pida tu email y tu contraseña. Después, entra sola.</p>
            <button type="button" onClick={notNow} className="mt-3 min-h-12 w-full rounded-full text-[16px] font-semibold text-ink-2">
              Ahora no
            </button>
          </div>
        </div>
      )}
    </>
  );
}
