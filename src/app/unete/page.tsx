import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import ConsoleBackdrop from "@/components/about/ConsoleBackdrop";
import VideoPlayer from "@/components/courses/VideoPlayer";
import { getCurrentUser } from "@/lib/auth/auth";
import { communityStats } from "@/lib/community/social";
import { getCommunity } from "@/lib/courses/queries";
import { toEmbed } from "@/lib/courses/video";
import { getOwnerName } from "@/lib/rewards/cards";
import { excerpt } from "@/lib/core/text";

export async function generateMetadata(): Promise<Metadata> {
  const c = await getCommunity();
  const description = c.description || excerpt(c.about_html, 160);
  return { title: c.name, description, openGraph: { title: c.name, description, images: c.about_media?.startsWith("/media/public/") ? [c.about_media] : undefined } };
}

/** Portada para quien no ha entrado: como la pantalla de inicio de una consola (lo que se edita en «Acerca de»). */
export default async function JoinPage() {
  if (await getCurrentUser()) redirect("/about");
  const [c, s, owner] = await Promise.all([getCommunity(), communityStats(), getOwnerName()]);
  const media = c.about_media;
  const isImage = !!media && /\.(png|jpe?g|webp|gif|avif)$/i.test(media);
  const isVideo = !!media && !isImage && !!toEmbed(media);
  const art = isImage ? media : c.avatar;

  return (
    <ConsoleBackdrop
      name={c.name}
      avatar={c.avatar}
      art={art}
      right={
        <Link href="/login" className="hidden rounded-full bg-white/10 px-4 py-2 text-[14px] font-semibold text-white ring-1 ring-white/15 backdrop-blur hover:bg-white/15 sm:block">
          Entrar
        </Link>
      }
    >
      <section className="mx-auto flex w-full max-w-[1200px] flex-1 items-end px-6 pb-16 pt-[34vh] sm:px-10 md:items-center md:pt-10">
        <div className="max-w-[620px]">
          <p className="text-[13px] font-medium uppercase tracking-[.22em] text-white/55">
            Comunidad privada · {s.members} {s.members === 1 ? "miembro" : "miembros"}
          </p>
          <h1 className="mt-4 text-[44px] font-semibold leading-[1] tracking-[-0.04em] [text-shadow:0_4px_30px_rgba(0,0,0,.5)] sm:text-[68px]">
            {c.name}
          </h1>
          {c.description && <p className="mt-5 text-[19px] leading-snug text-white/80 sm:text-[21px]">{c.description}</p>}
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link
              href="/login"
              className="ps-sel ps-big inline-flex items-center gap-2.5 rounded-full bg-[rgb(255,255,255)] px-8 py-4 text-[17px] font-semibold text-[#0a0d1c] hover:bg-[rgb(229,229,234)]"
            >
              <span aria-hidden className="text-[13px]">▶</span> Entrar
            </Link>
            {(c.about_html || isVideo) && (
              <a href="#mas" className="ps-sel rounded-full bg-white/10 px-7 py-4 text-[17px] font-semibold text-white ring-1 ring-white/15 backdrop-blur hover:bg-white/15">
                Saber más
              </a>
            )}
          </div>
          <div className="mt-8 flex flex-wrap gap-2 text-[14px] text-white/70">
            <span className="rounded-full bg-white/[.07] px-3.5 py-1.5 ring-1 ring-white/10">🔒 Solo para miembros</span>
            {c.price_text && <span className="rounded-full bg-white/[.07] px-3.5 py-1.5 ring-1 ring-white/10">🏷️ {c.price_text}</span>}
            <span className="rounded-full bg-white/[.07] px-3.5 py-1.5 ring-1 ring-white/10">👤 Creada por {owner}</span>
          </div>
        </div>
      </section>

      {(c.about_html || isVideo) && (
        <section id="mas" className="mx-auto w-full max-w-[900px] scroll-mt-8 px-6 pb-24 sm:px-10">
          <div className="rounded-3xl bg-white/[.055] p-6 shadow-[inset_0_0_0_1px_rgba(255,255,255,.08),0_20px_60px_-20px_rgba(0,0,0,.6)] backdrop-blur-xl sm:p-10">
            {isVideo && <VideoPlayer url={media!} />}
            {c.about_html && <div className={`prose-lesson ${isVideo ? "mt-8" : ""}`} dangerouslySetInnerHTML={{ __html: c.about_html }} />}
            <div className="mt-10 text-center">
              <Link href="/login" className="ps-sel ps-big inline-flex rounded-full bg-[rgb(255,255,255)] px-8 py-4 text-[17px] font-semibold text-[#0a0d1c] hover:bg-[rgb(229,229,234)]">
                Entrar en la escuela
              </Link>
            </div>
          </div>
        </section>
      )}
    </ConsoleBackdrop>
  );
}
