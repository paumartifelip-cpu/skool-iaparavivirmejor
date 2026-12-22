"use client";

import { EARN } from "@/lib/rewards/earn-rules";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import type { UnlockResult } from "@/lib/courses/actions";
import { toggleLessonComplete } from "@/lib/core/client-actions";
import type { Embed } from "@/lib/courses/video";
import UnlockCelebration from "@/components/layout/UnlockCelebration";
import { haptic, rain, sounds } from "@/lib/core/fx";
import Cover from "@/components/ui/Cover";

type Episode = { id: string; title: string; label: string; done: boolean; thumb: string | null };

type Props = {
  courseId: string;
  courseTitle: string;
  lesson: { id: string; title: string; label: string; content: string; done: boolean };
  video: Embed | null;
  next: { id: string; title: string; thumb: string | null } | null;
  episodes: Episode[];
  quiz: boolean;
};

import { loadYouTube, type YTPlayer } from "@/components/courses/cinema/youtube";

const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2];
const fmt = (s: number) => {
  s = Math.max(0, Math.floor(s));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
};

/** Reproductor a pantalla completa estilo plataforma de series, con controles propios. */
export default function CinemaPlayer({ courseId, courseTitle, lesson, video, next, episodes, quiz }: Props) {
  const router = useRouter();
  const box = useRef<HTMLDivElement>(null);
  const mount = useRef<HTMLDivElement>(null);
  const yt = useRef<YTPlayer | null>(null);
  const vid = useRef<HTMLVideoElement>(null);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const marked = useRef(lesson.done);
  /** Si falla al guardar «visto», hasta cuándo no se vuelve a intentar */
  const retryAt = useRef(0);

  const controllable = video?.type === "youtube" || video?.type === "file";
  /** Episodio sin vídeo: se lee. Barras sólidas, progreso de lectura y «visto» al llegar al final. */
  const reading = !video;
  const [readPct, setReadPct] = useState(0);
  const words = reading ? lesson.content.replace(/<[^>]+>/g, " ").split(/\s+/).filter(Boolean).length : 0;
  const minutes = Math.max(1, Math.round(words / 200));
  const [playing, setPlaying] = useState(false);
  const [waiting, setWaiting] = useState(controllable);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [loaded, setLoaded] = useState(0);
  const [volume, setVolumeState] = useState(100);
  const [muted, setMuted] = useState(false);
  const [rate, setRate] = useState(1);
  const [ui, setUi] = useState(true);
  const [panel, setPanel] = useState<"episodes" | "speed" | null>(null);
  const [full, setFull] = useState(false);
  const [done, setDone] = useState(lesson.done);
  const [toast, setToast] = useState<string | null>(null);
  const [unlocked, setUnlocked] = useState<UnlockResult>(null);
  const [countdown, setCountdown] = useState<number | null>(null);
  const backHref = `/classroom?serie=${courseId}`;
  const posKey = `cine-pos-${lesson.id}`;

  // ---------- Acciones sobre el vídeo ----------
  const api = useCallback(() => {
    const p = yt.current;
    const v = vid.current;
    return {
      play: () => (p ? p.playVideo() : v?.play()),
      pause: () => (p ? p.pauseVideo() : v?.pause()),
      seek: (s: number) => (p ? p.seekTo(s, true) : v && (v.currentTime = s)),
      time: () => (p ? p.getCurrentTime() : (v?.currentTime ?? 0)),
      duration: () => (p ? p.getDuration() : (v?.duration ?? 0)),
      loaded: () => (p ? p.getVideoLoadedFraction() : v && v.duration ? (v.buffered.length ? v.buffered.end(v.buffered.length - 1) / v.duration : 0) : 0),
      volume: (n: number) => (p ? p.setVolume(n) : v && (v.volume = n / 100)),
      mute: (m: boolean) => (p ? (m ? p.mute() : p.unMute()) : v && (v.muted = m)),
      rate: (r: number) => (p ? p.setPlaybackRate(r) : v && (v.playbackRate = r)),
    };
  }, []);

  const markDone = useCallback(async () => {
    // Con test: el episodio se completa aprobando el test, no al acabar el vídeo
    if (marked.current || quiz || Date.now() < retryAt.current) return;
    marked.current = true;
    try {
      const r = await toggleLessonComplete(lesson.id, true); // solo completa: si ya estaba hecha en otro sitio, no la desmarca
      // Se celebra cuando ya está guardado (sin conexión, antes se celebraba sin parar y no se guardaba nada)
      setDone(true);
      setToast(`+${EARN.lesson} monedas · Episodio visto`);
      setTimeout(() => setToast(null), 3500);
      sounds.done();
      haptic(15);
      // Huevo de pascua: episodio dorado.
      if (r.golden) {
        sounds.coins();
        haptic([10, 30, 10, 30, 10]);
        rain(["coin", "✨", "coin", "💛"], 50, 2800);
        setToast(`¡Episodio dorado! +${r.golden} monedas extra`);
        setTimeout(() => setToast(null), 4500);
      }
      if (r.unlock) setUnlocked(r.unlock);
      else if (r.reward) {
        sounds.coins();
        setToast(`¡Serie terminada! +${r.reward.packs} ${r.reward.packs === 1 ? "sobre" : "sobres"} para el juego${r.reward.coins ? ` y +${r.reward.coins} monedas` : ""}`);
        setTimeout(() => setToast(null), 5000);
      }
    } catch {
      marked.current = false;
      retryAt.current = Date.now() + 15_000;
      setToast("No se ha podido guardar. Lo intento otra vez en unos segundos.");
      setTimeout(() => setToast(null), 5000);
    }
  }, [lesson.id, quiz]);

  const onEnded = useCallback(() => {
    setPlaying(false);
    setUi(true);
    void markDone();
    try {
      localStorage.removeItem(posKey);
    } catch {}
    if (next) setCountdown(10);
  }, [markDone, next, posKey]);

  const onReady = useCallback(() => {
    setWaiting(false);
    const a = api();
    setDuration(a.duration());
    try {
      const saved = Number(localStorage.getItem(posKey));
      if (saved > 10 && saved < a.duration() - 20) a.seek(saved);
    } catch {}
    void a.play();
  }, [api, posKey]);

  // ---------- YouTube ----------
  useEffect(() => {
    if (video?.type !== "youtube" || !mount.current) return;
    let cancelled = false;
    const el = document.createElement("div");
    mount.current.appendChild(el);
    let player: YTPlayer | null = null;
    void loadYouTube().then((YT) => {
      if (cancelled) return;
      // Solo se usa cuando ya está listo: antes no tiene getCurrentTime y el reloj fallaba.
      player = new YT.Player(el, {
        videoId: video.id,
        host: "https://www.youtube-nocookie.com",
        width: "100%",
        height: "100%",
        playerVars: { autoplay: 1, controls: 0, disablekb: 1, modestbranding: 1, rel: 0, iv_load_policy: 3, playsinline: 1, fs: 0, start: video.start },
        events: {
          onReady: () => {
            if (cancelled) return;
            yt.current = player;
            onReady();
          },
          onStateChange: (e: { data: number }) => {
            if (e.data === 1) {
              setPlaying(true);
              setWaiting(false);
              setCountdown(null);
            } else if (e.data === 2) setPlaying(false);
            else if (e.data === 3) setWaiting(true);
            else if (e.data === 0) onEnded();
          },
        },
      });
    });
    return () => {
      cancelled = true;
      player?.destroy();
      yt.current = null;
    };
  }, [video, onReady, onEnded]);

  // ---------- Reloj: tiempo, carga, posición guardada y «visto» al 90 % ----------
  useEffect(() => {
    if (!controllable) return;
    let tick = 0;
    const id = setInterval(() => {
      const a = api();
      const t = a.time();
      const d = a.duration();
      setTime(t);
      if (d) setDuration(d);
      setLoaded(a.loaded());
      if (d && t / d > 0.9) void markDone();
      if (++tick % 20 === 0 && t > 10) {
        try {
          localStorage.setItem(posKey, String(Math.floor(t)));
        } catch {}
      }
    }, 250);
    return () => clearInterval(id);
  }, [controllable, api, markDone, posKey]);

  // ---------- Cuenta atrás al siguiente episodio ----------
  useEffect(() => {
    if (countdown === null || !next) return;
    if (countdown <= 0) {
      router.push(`/ver/${next.id}`);
      return;
    }
    const t = setTimeout(() => setCountdown((c) => (c === null ? null : c - 1)), 1000);
    return () => clearTimeout(t);
  }, [countdown, next, router]);

  // ---------- Pantalla completa ----------
  useEffect(() => {
    const on = () => setFull(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", on);
    return () => document.removeEventListener("fullscreenchange", on);
  }, []);
  const toggleFull = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void box.current?.requestFullscreen();
  }, []);

  // ---------- Controles ----------
  const togglePlay = useCallback(() => {
    const a = api();
    if (playing) a.pause();
    else void a.play();
  }, [api, playing]);
  const skip = useCallback(
    (s: number) => {
      const a = api();
      const t = Math.min(Math.max(0, a.time() + s), a.duration() || Infinity);
      a.seek(t);
      setTime(t);
    },
    [api]
  );
  const setVolume = (n: number) => {
    setVolumeState(n);
    api().volume(n);
    if (n > 0 && muted) {
      setMuted(false);
      api().mute(false);
    }
  };
  const toggleMute = useCallback(() => {
    setMuted((m) => {
      api().mute(!m);
      return !m;
    });
  }, [api]);
  const chooseRate = (r: number) => {
    setRate(r);
    api().rate(r);
    setPanel(null);
  };

  const wake = useCallback(() => {
    setUi(true);
    if (hideTimer.current) clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => setUi(false), 3000);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === "INPUT") return;
      if (e.key === "Escape" && panel) return setPanel(null);
      if (!controllable) return;
      if (e.key === " " || e.key === "k") {
        e.preventDefault();
        togglePlay();
      } else if (e.key === "ArrowRight") skip(10);
      else if (e.key === "ArrowLeft") skip(-10);
      else if (e.key === "f") toggleFull();
      else if (e.key === "m") toggleMute();
      else return;
      wake();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [controllable, panel, togglePlay, skip, toggleFull, toggleMute, wake]);

  const seekFromPointer = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
    const t = ratio * duration;
    setTime(t);
    api().seek(t);
  };

  const showUi = ui || !playing || panel !== null;
  const pct = duration ? (time / duration) * 100 : 0;

  return (
    <div
      ref={box}
      onMouseMove={wake}
      className={`fixed inset-0 z-50 overflow-hidden bg-black text-white ${reading ? "" : "select-none"} ${showUi ? "" : "cursor-none"}`}
    >
      {/* ---------- Vídeo ---------- */}
      {video?.type === "youtube" && (
        <>
          {/* Un poco más alto que la pantalla para esconder las barras de YouTube */}
          <div ref={mount} className="pointer-events-none absolute inset-x-0 -top-[60px] h-[calc(100%+120px)] [&>iframe]:h-full [&>iframe]:w-full" />
          <div className="absolute inset-0" onClick={togglePlay} onDoubleClick={toggleFull} />
        </>
      )}
      {video?.type === "file" && (
        <video
          ref={vid}
          src={video.src}
          autoPlay
          playsInline
          onLoadedMetadata={onReady}
          onPlay={() => {
            setPlaying(true);
            setCountdown(null);
          }}
          onPause={() => setPlaying(false)}
          onWaiting={() => setWaiting(true)}
          onPlaying={() => setWaiting(false)}
          onEnded={onEnded}
          onClick={togglePlay}
          onDoubleClick={toggleFull}
          className="absolute inset-0 h-full w-full"
        />
      )}
      {video?.type === "iframe" && (
        <iframe src={video.src} className="absolute inset-x-0 bottom-0 top-20 h-[calc(100%-5rem)] w-full" allow="autoplay; fullscreen; encrypted-media; picture-in-picture" allowFullScreen />
      )}
      {reading && (
        <div
          className="absolute inset-x-0 bottom-[104px] top-[84px] overflow-y-auto px-4 py-6"
          onScroll={(e) => {
            const el = e.currentTarget;
            const max = el.scrollHeight - el.clientHeight;
            const r = max > 0 ? el.scrollTop / max : 1;
            setReadPct(Math.round(r * 100));
            if (r > 0.92) void markDone();
          }}
        >
          <article className="mx-auto max-w-3xl rounded-xl bg-white px-6 py-8 text-ink shadow-2xl md:px-12 md:py-10">
            <p className="mb-2 text-[13px] font-bold uppercase tracking-[0.2em] text-[#e50914]">
              {lesson.label} · Lectura de {minutes} min
            </p>
            <h1 className="mb-6 text-3xl font-black leading-tight md:text-4xl">{lesson.title}</h1>
            {lesson.content ? (
              <div className="prose-lesson text-[17px] leading-[1.75] md:text-[18px]" dangerouslySetInnerHTML={{ __html: lesson.content }} />
            ) : (
              <p className="text-mute">Este episodio todavía no tiene contenido.</p>
            )}
            <div className="mt-10 flex flex-wrap items-center gap-3 border-t border-line pt-6">
              {done ? (
                <span className="font-bold text-[#16a34a]">✓ Episodio visto</span>
              ) : quiz ? (
                <Link href={`/classroom/${courseId}?md=${lesson.id}#test`} className="rounded-md bg-black px-6 py-3 font-bold text-white hover:bg-black/80">
                  Haz el test para completarlo
                </Link>
              ) : (
                <button onClick={() => void markDone()} className="rounded-md bg-black px-6 py-3 font-bold text-white hover:bg-black/80">
                  ✓ Marcar como visto
                </button>
              )}
              {next && (
                <Link href={`/ver/${next.id}`} className="ml-auto flex items-center gap-2 rounded-md bg-[#e50914] px-6 py-3 font-bold text-white hover:bg-[#c40812]">
                  Siguiente: <span className="max-w-[16rem] truncate font-medium">{next.title}</span> ▶
                </Link>
              )}
            </div>
          </article>
        </div>
      )}

      {waiting && controllable && (
        <div className="pointer-events-none absolute inset-0 grid place-items-center">
          <span className="h-16 w-16 animate-spin rounded-full border-4 border-white/20 border-t-[#e50914]" />
        </div>
      )}

      {/* ---------- Barra de arriba ---------- */}
      <div
        className={`absolute inset-x-0 top-0 flex items-center justify-between px-6 pt-6 transition-opacity duration-300 ${
          reading ? "bg-black pb-4" : "bg-gradient-to-b from-black/80 to-transparent pb-10"
        } ${showUi ? "opacity-100" : "pointer-events-none opacity-0"}`}
      >
        <Link href={backHref} aria-label="Volver" title="Volver a la serie" className="rounded-full p-2 transition hover:scale-110">
          <svg viewBox="0 0 24 24" className="h-9 w-9" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M19 12H5M12 19l-7-7 7-7" /></svg>
        </Link>
        <Link
          href={`/classroom/${courseId}?md=${lesson.id}`}
          title="Abrir la lección con sus materiales, comentarios y test"
          className="flex items-center gap-2 rounded-md bg-white/10 px-4 py-2 text-[15px] font-medium backdrop-blur transition hover:bg-white/20"
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><path d="M14 2v6h6M8 13h8M8 17h5" /></svg>
          Lección y materiales
        </Link>
      </div>

      {/* ---------- Aviso de monedas ---------- */}
      {toast && (
        <div className={`badge-pop absolute left-1/2 top-24 -translate-x-1/2 rounded-full px-5 py-2.5 text-[16px] font-bold shadow-lg ${toast.includes("dorado") ? "bg-gradient-to-r from-[#f7d774] via-[#ffe9a8] to-[#e8b730] text-[#5a3d00]" : "bg-[#0071e3]"}`}>{toast}</div>
      )}

      {/* ---------- Final: siguiente episodio / test ---------- */}
      {(countdown !== null || (!playing && time > 0 && duration > 0 && time >= duration - 1)) && (
        <div className="absolute bottom-40 right-8 w-[340px] max-w-[calc(100%-4rem)] space-y-3">
          {quiz && (
            <Link
              href={`/classroom/${courseId}?md=${lesson.id}#test`}
              className="block rounded-lg bg-[#f8d481] px-5 py-4 font-bold text-black shadow-xl hover:bg-[#f5c95c]"
              onClick={() => setCountdown(null)}
            >
              Haz el test para completar el episodio
            </Link>
          )}
          {next && (
            <div className="overflow-hidden rounded-lg bg-[#181818] shadow-2xl ring-1 ring-white/10">
              <Cover src={next.thumb} title={next.title} size="md" className="aspect-video w-full" />
              <div className="p-4">
                <p className="text-[13px] uppercase tracking-wider text-white/60">Siguiente episodio</p>
                <p className="mt-1 line-clamp-2 font-bold">{next.title}</p>
                <div className="mt-3 flex gap-2">
                  <Link href={`/ver/${next.id}`} className="flex-1 rounded-md bg-white px-4 py-2 text-center font-bold text-black hover:bg-white/80">
                    ▶ {countdown !== null ? `Empieza en ${countdown}` : "Ver ahora"}
                  </Link>
                  {countdown !== null && (
                    <button onClick={() => setCountdown(null)} className="rounded-md bg-white/15 px-4 py-2 font-medium hover:bg-white/25">
                      Quedarme
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ---------- Panel de episodios ---------- */}
      {panel === "episodes" && (
        <div className="absolute bottom-28 right-6 max-h-[60vh] w-[420px] max-w-[calc(100%-3rem)] overflow-y-auto rounded-lg bg-[#262626]/95 p-3 shadow-2xl backdrop-blur">
          <p className="px-2 pb-2 pt-1 text-[18px] font-bold">{courseTitle}</p>
          {episodes.map((ep) => (
            <Link
              key={ep.id}
              href={`/ver/${ep.id}`}
              replace
              className={`flex items-center gap-3 rounded-md p-2 transition ${ep.id === lesson.id ? "bg-white/15" : "hover:bg-white/10"}`}
            >
              <div className="relative aspect-video w-28 shrink-0 overflow-hidden rounded bg-black">
                <Cover src={ep.thumb} title={ep.title} size="none" className="h-full w-full" />
                {(ep.done || (ep.id === lesson.id && done)) && <span className="absolute inset-x-0 bottom-0 h-1 bg-[#e50914]" />}
              </div>
              <div className="min-w-0">
                <p className="text-[13px] text-white/60">{ep.label}</p>
                <p className="line-clamp-2 text-[15px] font-medium leading-snug">{ep.title}</p>
              </div>
            </Link>
          ))}
        </div>
      )}

      {/* ---------- Panel de velocidad ---------- */}
      {panel === "speed" && (
        <div className="absolute bottom-28 right-6 rounded-lg bg-[#262626]/95 p-5 shadow-2xl backdrop-blur">
          <p className="mb-3 text-[18px] font-bold">Velocidad de reproducción</p>
          <div className="flex gap-2">
            {SPEEDS.map((s) => (
              <button
                key={s}
                onClick={() => chooseRate(s)}
                className={`rounded-md px-3 py-2 text-[15px] font-medium ${rate === s ? "bg-white text-black" : "bg-white/10 hover:bg-white/20"}`}
              >
                {s === 1 ? "1x (normal)" : `${s}x`}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ---------- Barra de abajo ---------- */}
      <div
        className={`absolute inset-x-0 bottom-0 px-6 pb-5 transition-opacity duration-300 ${
          reading ? "bg-black pt-3" : "bg-gradient-to-t from-black/90 via-black/50 to-transparent pt-16"
        } ${showUi ? "opacity-100" : "pointer-events-none opacity-0"}`}
      >
        {reading && (
          <div className="mb-3 flex items-center gap-4" title="Cuánto llevas leído">
            <div className="relative h-1 flex-1 rounded-full bg-white/25">
              <div className="absolute inset-y-0 left-0 rounded-full bg-[#e50914] transition-[width] duration-150" style={{ width: `${done ? 100 : readPct}%` }} />
            </div>
            <span className="w-16 text-right text-[15px] tabular-nums text-white/80">{done ? 100 : readPct} %</span>
          </div>
        )}
        {controllable && (
          <div className="mb-3 flex items-center gap-4">
            <div
              className="group/bar relative h-6 flex-1 cursor-pointer touch-none"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                seekFromPointer(e);
              }}
              onPointerMove={(e) => e.currentTarget.hasPointerCapture(e.pointerId) && seekFromPointer(e)}
              role="slider"
              aria-label="Posición del vídeo"
              aria-valuemin={0}
              aria-valuemax={Math.round(duration)}
              aria-valuenow={Math.round(time)}
            >
              <div className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-white/25 transition-all group-hover/bar:h-1.5">
                <div className="absolute inset-y-0 left-0 rounded-full bg-white/35" style={{ width: `${loaded * 100}%` }} />
                <div className="absolute inset-y-0 left-0 rounded-full bg-[#e50914]" style={{ width: `${pct}%` }} />
              </div>
              <div className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#e50914] transition-transform group-hover/bar:scale-125" style={{ left: `${pct}%` }} />
            </div>
            <span className="w-16 text-right text-[16px] tabular-nums">{fmt(duration - time)}</span>
          </div>
        )}

        <div className="flex items-center gap-2 md:gap-5">
          {controllable && (
            <>
              <CtrlButton label={playing ? "Pausa (espacio)" : "Reproducir (espacio)"} onClick={togglePlay}>
                {playing ? (
                  <svg viewBox="0 0 24 24" className="h-9 w-9" fill="currentColor"><path d="M6 4h4v16H6zM14 4h4v16h-4z" /></svg>
                ) : (
                  <svg viewBox="0 0 24 24" className="h-9 w-9" fill="currentColor"><path d="M6 3.5v17L20 12z" /></svg>
                )}
              </CtrlButton>
              <CtrlButton label="Retroceder 10 s (←)" onClick={() => skip(-10)}>
                <SkipIcon back />
              </CtrlButton>
              <CtrlButton label="Avanzar 10 s (→)" onClick={() => skip(10)}>
                <SkipIcon />
              </CtrlButton>
              <div className="group/vol flex items-center">
                <CtrlButton label={muted ? "Activar sonido (m)" : "Silenciar (m)"} onClick={toggleMute}>
                  <svg viewBox="0 0 24 24" className="h-8 w-8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round">
                    <path d="M11 5 6 9H2v6h4l5 4z" fill="currentColor" />
                    {muted || volume === 0 ? (
                      <path d="m23 9-6 6M17 9l6 6" />
                    ) : (
                      <>
                        <path d="M15.5 8.5a5 5 0 0 1 0 7" />
                        {volume > 50 && <path d="M19 5a10 10 0 0 1 0 14" />}
                      </>
                    )}
                  </svg>
                </CtrlButton>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={muted ? 0 : volume}
                  onChange={(e) => setVolume(Number(e.target.value))}
                  aria-label="Volumen"
                  className="ml-1 w-0 accent-[#e50914] opacity-0 transition-all duration-200 group-hover/vol:w-24 group-hover/vol:opacity-100"
                />
              </div>
            </>
          )}

          <p className="mx-auto min-w-0 truncate px-2 text-center text-[17px] md:text-[19px]">
            <span className="font-bold">{courseTitle}</span> <span className="text-white/80">{lesson.label}</span>{" "}
            <span className="text-white/90">{lesson.title}</span>
          </p>

          {next && (
            <CtrlButton label={`Siguiente episodio: ${next.title}`} onClick={() => router.push(`/ver/${next.id}`)}>
              <svg viewBox="0 0 24 24" className="h-8 w-8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"><path d="M5 4v16l11-8z" /><path d="M19 4v16" strokeLinecap="round" /></svg>
            </CtrlButton>
          )}
          <CtrlButton label="Episodios" onClick={() => setPanel(panel === "episodes" ? null : "episodes")} active={panel === "episodes"}>
            <svg viewBox="0 0 24 24" className="h-8 w-8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"><rect x="2" y="9" width="15" height="11" rx="1" /><path d="M6 6h14v10M9 3h13v10" /></svg>
          </CtrlButton>
          {controllable && (
            <CtrlButton label="Velocidad" onClick={() => setPanel(panel === "speed" ? null : "speed")} active={panel === "speed"}>
              <svg viewBox="0 0 24 24" className="h-8 w-8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M4.9 19a9 9 0 1 1 14.2 0" /><path d="m12 13 4-5" /><circle cx="12" cy="13" r="1.5" fill="currentColor" /></svg>
            </CtrlButton>
          )}
          {!done && !quiz && !controllable && video && (
            <button onClick={() => void markDone()} className="rounded-md bg-white/15 px-4 py-2 text-[15px] font-medium hover:bg-white/25">
              ✓ Marcar como visto
            </button>
          )}
          <CtrlButton label={full ? "Salir de pantalla completa (f)" : "Pantalla completa (f)"} onClick={toggleFull}>
            {full ? (
              <svg viewBox="0 0 24 24" className="h-8 w-8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M9 3v6H3M15 3v6h6M9 21v-6H3M15 21v-6h6" /></svg>
            ) : (
              <svg viewBox="0 0 24 24" className="h-8 w-8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M3 9V3h6M21 9V3h-6M3 15v6h6M21 15v6h-6" /></svg>
            )}
          </CtrlButton>
        </div>
      </div>

      {unlocked && <UnlockCelebration result={unlocked} onClose={() => setUnlocked(null)} />}
    </div>
  );
}

function CtrlButton({ label, onClick, children, active }: { label: string; onClick: () => void; children: React.ReactNode; active?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      className={`grid h-12 w-12 shrink-0 place-items-center rounded-full transition hover:scale-110 ${active ? "text-[#e50914]" : ""}`}
    >
      {children}
    </button>
  );
}

function SkipIcon({ back }: { back?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="h-9 w-9" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <g transform={back ? undefined : "translate(24 0) scale(-1 1)"}>
        <path d="M4 12a8 8 0 1 0 2.4-5.7" />
        <path d="M4 3v4.5h4.5" />
      </g>
      <text x="12" y="15.5" textAnchor="middle" fontSize="7.5" fontWeight="700" fill="currentColor" stroke="none">
        10
      </text>
    </svg>
  );
}
