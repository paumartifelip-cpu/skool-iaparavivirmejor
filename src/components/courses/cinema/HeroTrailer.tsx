"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { loadYouTube, type YTPlayer } from "@/components/courses/cinema/youtube";

const START_AFTER_MS = 2500;
const PLAY_FOR_MS = 50_000;

/**
 * Avance de la portada en la vista Cine: a los pocos segundos el episodio empieza a verse en silencio
 * detrás del título, como en las plataformas de series. Solo se muestra cuando de verdad se está
 * reproduciendo (si el vídeo no se puede insertar, sigue la imagen de portada).
 */
export default function HeroTrailer({ videoId }: { videoId: string }) {
  const box = useRef<HTMLDivElement>(null);
  const mount = useRef<HTMLDivElement>(null);
  const player = useRef<YTPlayer | null>(null);
  const [state, setState] = useState<"waiting" | "playing" | "ended">("waiting");
  const [muted, setMuted] = useState(true);
  const [run, setRun] = useState(0);
  const [inView, setInView] = useState(true);
  const modalOpen = useSearchParams().has("serie");

  // Crea el reproductor (y lo vuelve a crear al pulsar «volver a ver»).
  useEffect(() => {
    if (matchMedia("(max-width: 767px), (prefers-reduced-motion: reduce)").matches) return;
    const host = mount.current;
    if (!host) return;
    let cancelled = false;
    let stop: ReturnType<typeof setTimeout> | undefined;
    const start = setTimeout(() => {
      void loadYouTube().then((YT) => {
        if (cancelled) return;
        const el = document.createElement("div");
        host.appendChild(el);
        player.current = new YT.Player(el, {
          videoId,
          host: "https://www.youtube-nocookie.com",
          width: "100%",
          height: "100%",
          playerVars: { autoplay: 1, mute: 1, controls: 0, disablekb: 1, modestbranding: 1, rel: 0, iv_load_policy: 3, playsinline: 1, fs: 0 },
          events: {
            onReady: (e: { target: YTPlayer }) => {
              const p = e.target;
              p.mute();
              const d = p.getDuration();
              // Se salta la presentación: empieza un poco más adelante en los vídeos largos.
              if (d > 180) p.seekTo(Math.min(120, Math.round(d * 0.12)), true);
              p.playVideo();
            },
            onStateChange: (e: { data: number }) => {
              if (e.data === 1) {
                setState("playing");
                stop ??= setTimeout(() => {
                  player.current?.pauseVideo();
                  setState("ended");
                }, PLAY_FOR_MS);
              } else if (e.data === 0) setState("ended");
            },
            onError: () => setState("ended"),
          },
        });
      });
    }, START_AFTER_MS);
    return () => {
      cancelled = true;
      clearTimeout(start);
      clearTimeout(stop);
      player.current?.destroy();
      player.current = null;
      host.replaceChildren();
    };
  }, [videoId, run]);

  // Se pausa si la portada sale de la pantalla o se abre la ficha de una serie.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setInView(e.intersectionRatio > 0.35), { threshold: [0, 0.35, 1] });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  useEffect(() => {
    if (state !== "playing") return;
    if (modalOpen || !inView) player.current?.pauseVideo();
    else player.current?.playVideo();
  }, [state, modalOpen, inView]);

  const toggleSound = () => {
    const p = player.current;
    if (!p) return;
    if (muted) {
      p.unMute();
      p.setVolume(80);
    } else p.mute();
    setMuted(!muted);
  };
  const replay = () => {
    setState("waiting");
    setMuted(true);
    setRun((n) => n + 1);
  };

  return (
    <>
      <div ref={box} className="pointer-events-none absolute inset-0 hidden overflow-hidden [container-type:size] md:block">
        <div
          ref={mount}
          className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 transition-opacity duration-[1500ms] [&>iframe]:h-full [&>iframe]:w-full ${
            state === "playing" ? "opacity-100" : "opacity-0"
          }`}
          // Ocupa toda la portada sin franjas y oculta los rótulos de YouTube por arriba y por abajo.
          style={{ width: "max(100cqw, 177.78cqh)", height: "max(100cqh, 56.25cqw)", scale: "1.2" }}
        />
      </div>
      {state !== "waiting" && (
        <button
          type="button"
          onClick={state === "playing" ? toggleSound : replay}
          aria-label={state === "playing" ? (muted ? "Activar sonido" : "Silenciar") : "Volver a ver el avance"}
          title={state === "playing" ? (muted ? "Activar sonido" : "Silenciar") : "Volver a ver el avance"}
          className="absolute bottom-28 right-6 z-[2] hidden h-11 w-11 place-items-center rounded-full border-2 border-white/70 bg-black/30 text-white backdrop-blur transition hover:bg-white/20 md:grid lg:right-14"
        >
          {state !== "playing" ? <ReplayIcon /> : muted ? <MutedIcon /> : <SoundIcon />}
        </button>
      )}
    </>
  );
}

function MutedIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M11 5 6 9H3v6h3l5 4z" fill="currentColor" />
      <path d="m22 9-6 6M16 9l6 6" />
    </svg>
  );
}
function SoundIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M11 5 6 9H3v6h3l5 4z" fill="currentColor" />
      <path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14" />
    </svg>
  );
}
function ReplayIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
      <path d="M3 3v5h5" />
    </svg>
  );
}
