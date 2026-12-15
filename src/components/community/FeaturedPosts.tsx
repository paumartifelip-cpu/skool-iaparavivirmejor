"use client";

import Link from "next/link";
import { useState } from "react";
import Avatar from "@/components/ui/Avatar";
import { sounds } from "@/lib/core/fx";

export type Featured = {
  id: string;
  title: string;
  text: string;
  thumb: string | null;
  bg: string;
  pinned: boolean;
  ago: string;
  likes: number;
  comments: number;
  category: string | null;
  author: { id: string; name: string; avatar: string | null; frame: string | null; level: number };
};

/**
 * Lo destacado de la comunidad, como la portada de una consola:
 * arriba la publicación elegida a lo grande; al pasar por cada ficha de abajo, cambia.
 */
export default function FeaturedPosts({ posts }: { posts: Featured[] }) {
  const [focusId, setFocusId] = useState<string | null>(null);
  const focus = posts.find((p) => p.id === focusId) ?? posts[0];
  if (!focus) return null;

  function hover(p: Featured) {
    if (p.id === focus.id) return;
    setFocusId(p.id);
    sounds.pop();
  }

  return (
    <div className="space-y-5">
      <section className="relative min-h-[360px] overflow-hidden rounded-[32px] bg-white shadow-[0_20px_60px_-30px_rgba(0,40,120,.35)] ring-1 ring-black/5">
        {focus.thumb ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img loading="lazy" decoding="async" key={focus.id} src={focus.thumb} alt="" className="album-bg absolute inset-0 h-full w-full scale-110 object-cover" style={{ filter: "blur(40px) saturate(1.4)" }} />
        ) : (
          <span key={focus.id} className="album-bg absolute inset-0 opacity-30 blur-3xl" style={{ background: focus.bg }} />
        )}
        <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(255,255,255,.96)_0%,rgba(255,255,255,.84)_50%,rgba(255,255,255,.45)_100%)]" />
        <div className="relative grid min-h-[360px] items-center gap-8 p-8 sm:p-11 lg:grid-cols-[1fr_minmax(0,420px)]">
          <div key={focus.id} className="cr-rise min-w-0">
            <p className="text-[13px] font-semibold uppercase tracking-[.22em] text-[#0a84ff]">
              {focus.pinned ? "📌 Fijado" : "Destacado"}
              {focus.category ? ` · ${focus.category}` : ""}
            </p>
            <h2 className="mt-3 line-clamp-3 text-[34px] font-bold leading-[1.05] tracking-[-0.035em] sm:text-[44px]">{focus.title}</h2>
            {focus.text && <p className="mt-3 line-clamp-2 max-w-[560px] text-[17px] leading-relaxed text-ink/70">{focus.text}</p>}
            <div className="mt-5 flex items-center gap-3 text-[14px]">
              <Avatar user={focus.author} size={36} level={focus.author.level} link={false} />
              <span className="min-w-0">
                <b className="block truncate">{focus.author.name}</b>
                <span className="text-mute">{focus.ago}</span>
              </span>
              <span className="ml-2 rounded-full bg-black/[.05] px-3 py-1 font-medium">❤️ {focus.likes}</span>
              <span className="rounded-full bg-black/[.05] px-3 py-1 font-medium">💬 {focus.comments}</span>
            </div>
            <Link prefetch={false} href={`/community/${focus.id}`} className="mt-6 inline-flex rounded-full bg-ink px-7 py-3 text-[17px] font-semibold text-white transition hover:scale-[1.03]">
              Leer y comentar ›
            </Link>
          </div>
          <Link
            key={`i${focus.id}`}
            href={`/community/${focus.id}`}
            className="cr-rise hidden overflow-hidden rounded-[24px] shadow-[0_30px_70px_-25px_rgba(0,40,120,.45)] ring-1 ring-black/5 lg:block"
          >
            {focus.thumb ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img loading="lazy" decoding="async" src={focus.thumb} alt="" className="aspect-[4/3] w-full object-cover" />
            ) : (
              <span className="relative grid aspect-[4/3] place-items-center p-8 text-center text-white" style={{ background: focus.bg }}>
                <span className="absolute inset-0 bg-[radial-gradient(circle_at_80%_10%,rgba(255,255,255,.3),transparent_45%)]" />
                <span className="relative line-clamp-4 text-[28px] font-bold leading-[1.1] tracking-[-0.02em]">{focus.title}</span>
              </span>
            )}
          </Link>
        </div>
      </section>

      {/* Fila de destacadas: al pasar, cambia la de arriba */}
      {posts.length > 1 && (
        <div className="-mx-5 overflow-x-auto px-5 pb-4 pt-2 [scrollbar-width:none]">
          <div className="flex w-max gap-4">
            {posts.map((p) => (
              <Link
                key={p.id}
                prefetch={false} href={`/community/${p.id}`}
                onMouseEnter={() => hover(p)}
                onFocus={() => hover(p)}
                data-on={p.id === focus.id}
                className="game-tile relative h-[150px] w-[240px] shrink-0 overflow-hidden rounded-[20px] text-white shadow-[0_10px_30px_-12px_rgba(0,0,0,.35)]"
              >
                {p.thumb ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img loading="lazy" decoding="async" src={p.thumb} alt="" className="absolute inset-0 h-full w-full object-cover" />
                ) : (
                  <span className="absolute inset-0" style={{ background: p.bg }} />
                )}
                <span className="absolute inset-0 bg-[linear-gradient(180deg,rgba(0,0,0,.05)_30%,rgba(0,0,0,.8))]" />
                {p.pinned && <span className="absolute left-3 top-3 rounded-full bg-white/90 px-2 py-0.5 text-[12px] font-semibold text-ink">📌</span>}
                <span className="absolute inset-x-0 bottom-0 p-3.5">
                  <b className="line-clamp-2 text-[15px] leading-tight">{p.title}</b>
                  <span className="mt-1 block text-[12px] text-white/75">
                    ❤️ {p.likes} · 💬 {p.comments}
                  </span>
                </span>
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
