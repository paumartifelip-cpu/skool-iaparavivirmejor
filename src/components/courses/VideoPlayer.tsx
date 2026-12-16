"use client";

import { useState } from "react";
import { preconnect } from "react-dom";
import { toEmbed } from "@/lib/courses/video";

const ALLOW = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen";

/** Cada vídeo empieza de cero: al cambiar de lección no se queda la portada (ni el reproductor) del anterior. */
export default function VideoPlayer({ url }: { url: string }) {
  return <Player key={url} url={url} />;
}

function Player({ url }: { url: string }) {
  const v = toEmbed(url);
  const [playing, setPlaying] = useState(false);
  // Abre por adelantado la conexión con YouTube: la portada sale antes y, al pulsar Play, el vídeo arranca antes.
  if (v?.type === "youtube") {
    preconnect("https://i.ytimg.com");
    preconnect("https://www.youtube-nocookie.com");
  }
  // Portada en WebP (pesa menos que la JPG); si el vídeo no tiene portada grande, la normal.
  const [thumb, setThumb] = useState(v?.type === "youtube" ? `https://i.ytimg.com/vi_webp/${v.id}/maxresdefault.webp` : "");

  if (!v) {
    return (
      <p className="rounded-xl bg-page p-4 text-sm text-mute max-sm:[&>a]:break-all">
        No se reconoce este enlace de vídeo:{" "}
        <a href={url} target="_blank" rel="noopener noreferrer" className="underline">{url}</a>
      </p>
    );
  }

  return (
    <div className="relative aspect-video w-full overflow-hidden rounded-[24px] bg-black">
      {v.type === "file" ? (
        <video src={v.src} controls playsInline preload="metadata" className="h-full w-full" />
      ) : v.type === "youtube" && !playing ? (
        <button onClick={() => setPlaying(true)} className="group absolute inset-0 h-full w-full" aria-label="Reproducir vídeo">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={thumb}
            alt=""
            className="h-full w-full object-cover"
            fetchPriority="high"
            decoding="async"
            onError={() => setThumb(`https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`)}
            onLoad={(e) => {
              // YouTube devuelve una imagen gris de 120 px si no hay portada en alta
              if (e.currentTarget.naturalWidth <= 120) setThumb(`https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`);
            }}
          />
          <span className="absolute inset-0 bg-black/10 transition group-hover:bg-black/0" />
          <span className="absolute left-1/2 top-1/2 grid h-[68px] w-[96px] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-2xl bg-[#ff0033] shadow-lg transition group-hover:scale-110">
            <svg viewBox="0 0 24 24" className="ml-1 h-9 w-9 fill-white"><path d="M8 5v14l11-7z" /></svg>
          </span>
        </button>
      ) : (
        <iframe
          src={v.type === "youtube" ? `${v.src}&autoplay=1` : v.src}
          className="absolute inset-0 h-full w-full"
          allow={ALLOW}
          allowFullScreen
        />
      )}
    </div>
  );
}
