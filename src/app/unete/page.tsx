import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import LightEntry from "@/components/about/LightEntry";
import { planPrices } from "@/lib/billing/stripe";
import VideoPlayer from "@/components/courses/VideoPlayer";
import { getCurrentUser, hasActiveSub } from "@/lib/auth/auth";
import { getCommunity } from "@/lib/courses/queries";
import { toEmbed } from "@/lib/courses/video";
import { excerpt } from "@/lib/core/text";

export async function generateMetadata(): Promise<Metadata> {
  const c = await getCommunity();
  const description = c.description || excerpt(c.about_html, 160);
  return { title: c.name, description, openGraph: { title: c.name, description, images: c.about_media?.startsWith("/media/public/") ? [c.about_media] : ["/opengraph-image.png"] } };
}

/** Portada para quien no ha entrado: como la pantalla de inicio de una consola (lo que se edita en Ajustes de la comunidad › Portada pública). */
/**
 * Las dos opciones. En el ordenador, al pasar de una a otra, la que se señala crece y la otra se apaga
 * (el movimiento de consola de antes); en el móvil se quedan quietas.
 */
const OPT =
  "flex items-center gap-3.5 rounded-[22px] px-4 py-4 outline-offset-4 lg:transition lg:duration-300 lg:ease-[cubic-bezier(.2,.8,.2,1)] lg:group-hover/opts:scale-[.97] lg:group-hover/opts:opacity-55 lg:hover:!scale-[1.03] lg:hover:!opacity-100 lg:hover:shadow-[0_22px_44px_-18px_rgba(0,0,0,.45)] lg:focus-visible:scale-[1.03] lg:px-5 lg:py-5";

export default async function JoinPage({ searchParams }: { searchParams: Promise<{ regalo?: string }> }) {
  const user = await getCurrentUser();
  // Con el descuento del árbol de regalos («?regalo=1»), quien ya tiene cuenta pero aún no paga va a donde se paga
  if (user) redirect((await searchParams).regalo && user.access === "pago" && !hasActiveSub(user) ? "/suscripcion" : "/inicio");
  const [c, prices] = await Promise.all([getCommunity(), planPrices().catch(() => [])]);
  const monthly = prices.find((p) => p.plan === "mensual");
  // El precio de Stripe, como en «Hazte alumno» (si Stripe no contesta, el de siempre)
  const cur = monthly?.currency.toLowerCase();
  const n = monthly ? monthly.amount / 100 : 59;
  const desde = !monthly || cur === "usd" ? `$${n}` : cur === "eur" ? `${n} €` : `${n} ${cur!.toUpperCase()}`;
  const media = c.about_media;
  const isImage = !!media && /\.(png|jpe?g|webp|gif|avif)$/i.test(media);
  const isVideo = !!media && !isImage && !!toEmbed(media);

  const ENTRAR = (
    <Link href="/login" className="hidden min-h-11 items-center rounded-full bg-white/85 px-4 text-[14px] font-semibold shadow-[0_6px_20px_-8px_rgba(0,0,0,.25)] backdrop-blur-md hover:bg-white sm:inline-flex">
      Ya soy alumno · Entrar
    </Link>
  );
  return (
    <LightEntry name={c.name} right={ENTRAR}>
      <h1 className="text-[34px] font-extrabold leading-[1.05] tracking-[-0.03em] sm:text-[44px] lg:text-[60px]">{c.name}</h1>
      {c.description && <p className="mt-2 text-[17px] leading-snug text-[#4a5163] sm:text-[19px]">{c.description}</p>}
      {/* La pregunta de entrada, clara: ¿ya eres alumno o todavía no? Se distinguen por la luz (negro / blanco), no solo por el color */}
      <p className="mt-6 text-[15px] font-semibold text-[#6b7080]">¿Ya eres alumno de la escuela?</p>
      <div className="group/opts mt-2.5 grid gap-2.5">
        <Link href="/login" autoFocus className={`group ${OPT} bg-[#14161f] text-white hover:bg-black`}>
          <span aria-hidden className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white/15 text-[20px]">✓</span>
          <span className="min-w-0 flex-1">
            <span className="block text-[18px] font-bold leading-tight">Sí, ya soy alumno</span>
            <span className="mt-0.5 block text-[14px] text-white/65">Entra con tu email</span>
          </span>
          <span aria-hidden className="text-[22px] text-white/50 transition group-hover:translate-x-0.5">›</span>
        </Link>
        <Link href="/por-dentro" className={`group ${OPT} bg-[#f7d150] text-[#2b1f00] hover:bg-[#f4ca3a]`}>
          <span aria-hidden className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#2b1f00] text-[#f7d150]">
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
              <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" />
              <circle cx="12" cy="12" r="3" />
            </svg>
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[18px] font-bold leading-tight">Ver la escuela por dentro</span>
            <span className="mt-0.5 block text-[14px] text-[#2b1f00]/75">Mírala gratis, sin apuntarte</span>
          </span>
          <span aria-hidden className="text-[22px] text-[#2b1f00]/60 transition group-hover:translate-x-0.5">›</span>
        </Link>
        <Link href="/apuntate" className={`group ${OPT} bg-white ring-1 ring-black/[.08] hover:bg-[#fafafa]`}>
          <span aria-hidden className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#ff6a1a] text-[24px] font-light text-white">+</span>
          <span className="min-w-0 flex-1">
            <span className="block text-[18px] font-bold leading-tight">Quiero hacerme alumno</span>
            <span className="mt-0.5 block text-[14px] text-[#6b7080]">Desde {desde} al mes · sin permanencia</span>
          </span>
          <span aria-hidden className="text-[22px] text-[#8e8e93] transition group-hover:translate-x-0.5">›</span>
        </Link>
      </div>
      {(c.about_html || isVideo) && (
        <a href="#mas" className="mt-4 inline-flex min-h-11 items-center text-[15px] font-semibold text-[#6b7080] hover:text-[#14161f]">
          Saber más sobre la escuela ↓
        </a>
      )}

      {(c.about_html || isVideo) && (
        <section id="mas" className="mt-6 scroll-mt-6 rounded-[24px] bg-white p-5 sm:p-8">
          {isVideo && <VideoPlayer url={media!} />}
          {c.about_html && <div className={`prose-lesson ${isVideo ? "mt-6" : ""}`} dangerouslySetInnerHTML={{ __html: c.about_html }} />}
          <div className="mt-8 grid gap-2.5 sm:grid-cols-2">
            <Link href="/apuntate" className="inline-flex min-h-[52px] items-center justify-center rounded-full bg-[#ff6a1a] px-6 text-[17px] font-semibold text-white hover:bg-[#f25c0c]">
              Quiero apuntarme
            </Link>
            <Link href="/login" className="inline-flex min-h-[52px] items-center justify-center rounded-full bg-[#14161f] px-6 text-[17px] font-semibold text-white hover:bg-black">
              Ya soy alumno
            </Link>
          </div>
        </section>
      )}
    </LightEntry>
  );
}
