"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { sounds } from "@/lib/core/fx";
import type { Slide, Story } from "@/lib/community/stories";
import { initial } from "@/lib/core/initial";

const KEY = "historias-vistas";
const DURATION = 6000;
const noop = () => () => {};

function readSeen(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(KEY) ?? "[]") as string[]);
  } catch {
    return new Set();
  }
}
function markSeen(id: string) {
  const s = readSeen();
  if (s.has(id)) return;
  s.add(id);
  localStorage.setItem(KEY, JSON.stringify([...s].slice(-400)));
}

const RING_NEW = "conic-gradient(from 210deg,#ff2d95,#ff9f0a,#ffd60a,#30d158,#0a84ff,#bf5af2,#ff2d95)";
const RING_SEEN = "#d1d1d6";

function Circle({ story, seen, onOpen }: { story: Story; seen: boolean; onOpen: () => void }) {
  return (
    <button onClick={onOpen} onMouseEnter={() => sounds.pop()} className="group flex w-[84px] shrink-0 flex-col items-center gap-1.5 text-center">
      <span className="block rounded-full p-[3px] transition duration-300 group-hover:scale-110" style={{ background: seen ? RING_SEEN : RING_NEW }}>
        <span className="block rounded-full bg-white p-[3px]">
          {story.avatar ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img loading="lazy" decoding="async" src={story.avatar} alt="" className="h-[66px] w-[66px] rounded-full object-cover" />
          ) : (
            <span className="grid h-[66px] w-[66px] place-items-center rounded-full bg-[linear-gradient(150deg,#0a84ff,#5e2bff)] text-[30px]">
              {story.emoji ?? initial(story.name)}
            </span>
          )}
        </span>
      </span>
      <span className={`w-full truncate text-[12px] ${seen ? "text-mute" : "font-semibold text-ink"}`}>{story.avatar ? story.name.split(" ")[0] : story.name}</span>
    </button>
  );
}

/** Fila de historias arriba de la comunidad. La primera sirve para compartir tu novedad. */
export default function Stories({ stories, me }: { stories: Story[]; me: { name: string; avatar: string | null } }) {
  const mounted = useSyncExternalStore(noop, () => true, () => false);
  const [seen, setSeen] = useState<Set<string>>(() => (typeof window === "undefined" ? new Set() : readSeen()));
  const [open, setOpen] = useState<number | null>(null);
  const isSeen = (s: Story) => mounted && s.slides.every((x) => seen.has(x.id));
  // Las no vistas primero, como en Instagram
  const ordered = [...stories].sort((a, b) => Number(isSeen(a)) - Number(isSeen(b)));

  const close = useCallback(() => {
    setOpen(null);
    setSeen(readSeen());
  }, []);

  return (
    <>
      <div className="-mx-5 overflow-x-auto px-5 pb-1 pt-1 [scrollbar-width:none]">
        <div className="flex w-max gap-3">
          <button
            onClick={() => (sounds.pop(), window.dispatchEvent(new Event("compose:open")))}
            className="group flex w-[84px] shrink-0 flex-col items-center gap-1.5 text-center"
          >
            <span className="relative block rounded-full p-[3px] transition duration-300 group-hover:scale-110">
              <span className="block rounded-full bg-white p-[3px]">
                {me.avatar ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img loading="lazy" decoding="async" src={me.avatar} alt="" className="h-[66px] w-[66px] rounded-full object-cover" />
                ) : (
                  <span className="grid h-[66px] w-[66px] place-items-center rounded-full bg-[#e8e8ed] text-[26px] font-bold text-ink-2">{initial(me.name)}</span>
                )}
              </span>
              <span className="absolute bottom-0.5 right-0.5 grid h-6 w-6 place-items-center rounded-full border-[3px] border-white bg-[#0a84ff] text-[16px] font-bold leading-none text-white">+</span>
            </span>
            <span className="w-full truncate text-[12px] font-medium text-ink-2">Comparte</span>
          </button>
          {ordered.map((s) => (
            <Circle key={s.id} story={s} seen={isSeen(s)} onOpen={() => (sounds.shimmer(), setOpen(stories.indexOf(s)))} />
          ))}
        </div>
      </div>
      {mounted && open !== null && createPortal(<Viewer stories={stories} start={open} onClose={close} />, document.body)}
    </>
  );
}

function Viewer({ stories, start, onClose }: { stories: Story[]; start: number; onClose: () => void }) {
  const [si, setSi] = useState(start);
  const [i, setI] = useState(() => {
    // Empieza por la primera que no has visto
    const seen = readSeen();
    const k = stories[start].slides.findIndex((x) => !seen.has(x.id));
    return k < 0 ? 0 : k;
  });
  const [paused, setPaused] = useState(false);
  const story = stories[si];
  const slide = story.slides[i];

  const next = useCallback(() => {
    if (i + 1 < story.slides.length) setI(i + 1);
    else if (si + 1 < stories.length) {
      setSi(si + 1);
      setI(0);
    } else onClose();
  }, [i, si, story.slides.length, stories.length, onClose]);
  const prev = useCallback(() => {
    if (i > 0) setI(i - 1);
    else if (si > 0) {
      setSi(si - 1);
      setI(stories[si - 1].slides.length - 1);
    }
  }, [i, si, stories]);

  useEffect(() => markSeen(slide.id), [slide.id]);
  useEffect(() => {
    if (paused) return;
    const t = setTimeout(next, DURATION);
    return () => clearTimeout(t);
  }, [next, paused, slide.id]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") next();
      if (e.key === "ArrowLeft") prev();
    };
    window.addEventListener("keydown", k);
    const o = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", k);
      document.body.style.overflow = o;
    };
  }, [next, prev, onClose]);

  return (
    <div className="fixed inset-0 z-[100] grid place-items-center bg-black/90 backdrop-blur-xl" onClick={onClose}>
      <div
        className="story-in relative h-[min(86vh,820px)] w-[min(94vw,470px)] overflow-hidden rounded-[28px] text-white shadow-[0_40px_120px_rgba(0,0,0,.6)]"
        onClick={(e) => e.stopPropagation()}
        onPointerDown={() => setPaused(true)}
        onPointerUp={() => setPaused(false)}
        onPointerLeave={() => setPaused(false)}
      >
        <SlideView key={slide.id} slide={slide} />

        {/* Barras de progreso */}
        <div className="absolute inset-x-3 top-3 z-20 flex gap-1">
          {story.slides.map((s, k) => (
            <span key={s.id} className="h-[3px] flex-1 overflow-hidden rounded-full bg-white/30">
              <span
                key={k === i ? slide.id : undefined}
                className="block h-full rounded-full bg-white"
                style={
                  k < i
                    ? { width: "100%" }
                    : k === i
                      ? { width: "100%", animation: `story-bar ${DURATION}ms linear forwards`, animationPlayState: paused ? "paused" : "running" }
                      : { width: 0 }
                }
              />
            </span>
          ))}
        </div>

        {/* Quién */}
        <div className="absolute inset-x-4 top-7 z-20 flex items-center gap-2.5">
          {story.avatar ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img loading="lazy" decoding="async" src={story.avatar} alt="" className="h-9 w-9 rounded-full object-cover ring-2 ring-white/70" />
          ) : (
            <span className="grid h-9 w-9 place-items-center rounded-full bg-white/20 text-[18px]">{story.emoji}</span>
          )}
          <span className="text-[15px] font-semibold drop-shadow">{story.name}</span>
          <button onClick={onClose} className="ml-auto grid h-9 w-9 place-items-center rounded-full text-[22px] hover:bg-white/15" aria-label="Cerrar">
            ✕
          </button>
        </div>

        {/* Toques: izquierda atrás, derecha adelante */}
        <button className="absolute inset-y-0 left-0 z-10 w-1/3" onClick={prev} aria-label="Anterior" />
        <button className="absolute inset-y-0 right-0 z-10 w-1/3" onClick={next} aria-label="Siguiente" />

        {slide.href && (
          <Link
            href={slide.href}
            onClick={onClose}
            className="absolute inset-x-6 bottom-6 z-20 rounded-full py-3.5 text-center text-[16px] font-semibold shadow-[0_10px_30px_rgba(0,0,0,.35)] transition hover:scale-[1.02]"
            style={{ background: "#fff", color: "#070a17" }}
          >
            {slide.cta ?? "Ver"} ›
          </Link>
        )}
      </div>

      {/* Flechas de escritorio */}
      <button onClick={(e) => (e.stopPropagation(), prev())} className="absolute left-[max(2vw,calc(50%-330px))] hidden h-12 w-12 place-items-center rounded-full bg-white/15 text-[24px] text-white hover:bg-white/25 sm:grid" aria-label="Anterior">
        ‹
      </button>
      <button onClick={(e) => (e.stopPropagation(), next())} className="absolute right-[max(2vw,calc(50%-330px))] hidden h-12 w-12 place-items-center rounded-full bg-white/15 text-[24px] text-white hover:bg-white/25 sm:grid" aria-label="Siguiente">
        ›
      </button>
    </div>
  );
}

function SlideView({ slide }: { slide: Slide }) {
  return (
    <div className="absolute inset-0" style={{ background: slide.bg }}>
      {slide.image && (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img loading="lazy" decoding="async" src={slide.image} alt="" className="story-zoom absolute inset-0 h-full w-full object-cover" />
          <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(0,0,0,.45)_0%,transparent_22%,transparent_38%,rgba(0,0,0,.92)_82%)]" />
        </>
      )}
      <div className={`absolute inset-x-0 flex flex-col px-7 ${slide.image ? "bottom-24" : "inset-y-0 justify-center pb-10 text-center"}`}>
        {slide.emoji && !slide.image && <div className="story-pop mb-5 text-[96px] leading-none drop-shadow-[0_10px_30px_rgba(0,0,0,.4)]">{slide.emoji}</div>}
        <p className="text-[13px] font-semibold uppercase tracking-[.2em] text-white/75">{slide.kicker}</p>
        <h3 className="mt-2 text-[30px] font-bold leading-[1.08] tracking-[-0.02em]">{slide.title}</h3>
        {slide.text && <p className="mt-3 text-[16px] leading-relaxed text-white/85">{slide.text}</p>}
      </div>
    </div>
  );
}
