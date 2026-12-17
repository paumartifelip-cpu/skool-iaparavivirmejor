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
  return { title: c.name, description, openGraph: { title: c.name, description, images: c.about_media?.startsWith("/media/public/") ? [c.about_media] : ["/opengraph-image.png"] } };
}

/** Portada para quien no ha entrado: como la pantalla de inicio de una consola (lo que se edita en Ajustes de la comunidad › Portada pública). */
export default async function JoinPage() {
  if (await getCurrentUser()) redirect("/inicio");
  const [c, s, owner] = await Promise.all([getCommunity(), communityStats(), getOwnerName()]);
  const media = c.about_media;
  const isImage = !!media && /\.(png|jpe?g|webp|gif|avif)$/i.test(media);
  const isVideo = !!media && !isImage && !!toEmbed(media);

  return (
    <ConsoleBackdrop
      name={c.name}
      cover="full"
      right={
        <Link href="/login" className="hidden rounded-full bg-white/10 px-4 py-2 text-[14px] font-semibold text-white ring-1 ring-white/15 backdrop-blur hover:bg-white/15 sm:block">
          Ya soy alumno · Entrar
        </Link>
      }
    >
      <section className="mx-auto flex w-full max-w-[1200px] flex-1 items-end px-6 pb-12 pt-[18vh] max-sm:items-center max-sm:px-4 max-sm:pb-4 max-sm:pt-0 sm:px-10 md:items-center md:pt-10">
        <div className="max-w-[680px] max-sm:w-full">
          <p className="text-[13px] font-medium uppercase tracking-[.22em] text-white/55 max-sm:hidden">
            {/* El número de alumnos solo se enseña cuando ya es grande (con pocos, resta en vez de sumar) */}
            Escuela privada{s.members >= 50 ? ` · ${s.members} alumnos` : ""}
          </p>
          <h1 className="mt-4 max-sm:mt-0 max-sm:text-[30px] max-sm:leading-[1.05] text-[44px] font-semibold leading-[1] tracking-[-0.04em] [text-shadow:0_4px_30px_rgba(0,0,0,.5)] sm:text-[68px]">
            {c.name}
          </h1>
          {c.description && <p className="mt-5 max-sm:mt-3 text-[19px] leading-snug text-white/80 sm:text-[21px]">{c.description}</p>}
          {/* La pregunta de entrada, clara: ¿ya eres alumno o todavía no? */}
          <p className="mt-9 max-sm:mt-5 max-sm:text-white text-[15px] font-medium text-white/70">¿Ya eres alumno de la escuela?</p>
          <div className="mt-3 max-sm:mt-2 grid max-sm:gap-3 gap-5 sm:grid-cols-2">
            <Link
              href="/login"
              autoFocus
              className="ps-sel ps-big group flex items-center gap-4 rounded-3xl bg-[rgb(255,255,255)] p-5 max-sm:p-4 text-[#0a0d1c] shadow-[0_20px_50px_-20px_rgba(0,0,0,.8)] hover:bg-[rgb(242,242,247)]"
            >
              <span aria-hidden className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-[#0a72ef] text-[22px] text-white">✓</span>
              <span className="min-w-0 flex-1">
                <span className="block text-[19px] font-semibold leading-tight">Sí, ya soy alumno</span>
                <span className="mt-0.5 block text-[14px] text-[#3c3c43]/70 max-sm:hidden">Entra con tu email y tu contraseña</span>
              </span>
              <span aria-hidden className="text-[22px] text-[#0a72ef] transition group-hover:translate-x-0.5">›</span>
            </Link>
            <Link
              href="/apuntate"
              className="ps-sel ps-big group flex items-center gap-4 rounded-3xl bg-white/[.09] p-5 max-sm:p-4 text-white ring-1 ring-white/20 backdrop-blur-xl hover:bg-white/[.14]"
            >
              <span aria-hidden className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-[linear-gradient(160deg,#34c759,#0a8f3c)] text-[24px] font-light">+</span>
              <span className="min-w-0 flex-1">
                <span className="block text-[19px] font-semibold leading-tight">Quiero hacerme alumno</span>
                <span className="mt-0.5 block text-[14px] text-white/65">Desde $59 al mes · Cancelas cuando quieras</span>
              </span>
              <span aria-hidden className="text-[22px] text-white/70 transition group-hover:translate-x-0.5">›</span>
            </Link>
          </div>
          {(c.about_html || isVideo) && (
            <a href="#mas" className="mt-5 inline-block max-sm:mt-2 max-sm:min-h-12 max-sm:py-3 text-[15px] font-medium text-white/65 hover:text-white">
              Saber más sobre la escuela ↓
            </a>
          )}
          <div className="mt-8 flex max-sm:hidden flex-wrap gap-2 text-[14px] text-white/70">
            <span className="rounded-full bg-white/[.07] px-3.5 py-1.5 ring-1 ring-white/10">🔒 Solo para miembros</span>
            {c.price_text && <span className="rounded-full bg-white/[.07] px-3.5 py-1.5 ring-1 ring-white/10">🏷️ {c.price_text}</span>}
            <span className="rounded-full bg-white/[.07] px-3.5 py-1.5 ring-1 ring-white/10">👤 Creada por {owner}</span>
          </div>
        </div>
      </section>

      {(c.about_html || isVideo) && (
        <section id="mas" className="mx-auto w-full max-w-[900px] scroll-mt-8 px-6 max-sm:px-4 max-sm:pb-8 pb-24 sm:px-10">
          <div className="rounded-3xl bg-white/[.055] p-6 max-sm:p-4 shadow-[inset_0_0_0_1px_rgba(255,255,255,.08),0_20px_60px_-20px_rgba(0,0,0,.6)] backdrop-blur-xl sm:p-10">
            {isVideo && <VideoPlayer url={media!} />}
            {c.about_html && <div className={`prose-lesson ${isVideo ? "mt-8" : ""}`} dangerouslySetInnerHTML={{ __html: c.about_html }} />}
            <div className="mt-10 text-center">
              <div className="flex flex-wrap justify-center gap-3">
                <Link href="/apuntate" className="ps-sel ps-big inline-flex rounded-full bg-[rgb(255,255,255)] max-sm:w-full max-sm:justify-center px-8 py-4 text-[17px] font-semibold text-[#0a0d1c] hover:bg-[rgb(229,229,234)]">
                  Quiero apuntarme
                </Link>
                <Link href="/login" className="ps-sel rounded-full bg-white/10 max-sm:w-full px-7 py-4 text-[17px] font-semibold text-white ring-1 ring-white/15 backdrop-blur hover:bg-white/15">
                  Ya soy alumno
                </Link>
              </div>
            </div>
          </div>
        </section>
      )}
    </ConsoleBackdrop>
  );
}
