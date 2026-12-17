import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import PublicShell from "@/components/layout/PublicShell";
import Cover from "@/components/ui/Cover";
import { getPublicEvent } from "@/lib/community/social";
import { resolveClassStart, spainDay, spainTime } from "@/lib/community/live-share";
import { getCommunity } from "@/lib/courses/queries";
import LocalTime from "./LocalTime";

/**
 * Página pública de una clase en directo: es el enlace que va en «Compartir por WhatsApp».
 * WhatsApp enseña su foto (opengraph-image) y aquí cada uno ve la hora de su país.
 * Solo lleva lo público de la clase: ni el enlace de Zoom ni nada de los alumnos.
 */
type Props = PageProps<"/directo/[id]">;

/** La portada vista desde fuera: las subidas piden sesión, así que van por /directo/[id]/foto. */
function publicCover(ev: { id: string; cover: string | null }) {
  return ev.cover?.startsWith("/media/") ? `/directo/${encodeURIComponent(ev.id)}/foto` : ev.cover;
}

async function load({ params, searchParams }: Props) {
  const ev = await getPublicEvent((await params).id);
  if (!ev) return null;
  const raw = (await searchParams).d;
  const d = typeof raw === "string" && /^\d{10,14}$/.test(raw) ? Number(raw) : null;
  const start = resolveClassStart(ev, d, Date.now());
  return { ev, start };
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const r = await load(props);
  if (!r) return {};
  const title = `Clase en directo: ${r.ev.title}`;
  const description = `${spainDay(r.start)}, ${spainTime(r.start)} (hora de España).${r.ev.topic ? ` ${r.ev.topic.slice(0, 160)}` : ""}`;
  // La foto: la portada de la clase (las de /seed/ con su JPG gemelo, que es lo que mejor enseña WhatsApp).
  // Sin portada, una imagen hecha con el título.
  const c = r.ev.cover ?? "";
  const image = !c ? `/directo/${encodeURIComponent(r.ev.id)}/imagen` : c.startsWith("/seed/") ? c.replace(/\.webp$/i, ".jpg") : (publicCover(r.ev) ?? c);
  const images = [{ url: image, alt: title, ...(c ? {} : { width: 1200, height: 630 }) }];
  return {
    title,
    description,
    robots: { index: false, follow: false },
    openGraph: { title, description, type: "website", images },
    twitter: { card: "summary_large_image", title, description, images },
  };
}

export default async function DirectoPage(props: Props) {
  const r = await load(props);
  if (!r) notFound();
  const { ev, start } = r;
  const end = start + ev.duration_min * 60e3;
  const community = await getCommunity();
  const ended = Date.now() > end; // eslint-disable-line react-hooks/purity

  return (
    <PublicShell claro>
      <div className="grid items-start gap-8 md:grid-cols-[minmax(0,520px)_1fr]">
        <Cover src={publicCover(ev)} title={ev.title} size="lg" className="aspect-[16/9] w-full rounded-[24px]" />
        <div>
          <p className="text-[20px] font-medium leading-tight text-[#6b7080] sm:text-[22px]">Clase en directo</p>
          <h1 className="mt-1 text-[32px] font-extrabold leading-[1.1] tracking-[-0.02em] text-[#14161f] sm:text-[42px]">{ev.title}</h1>
          <div className="mt-5 rounded-[24px] bg-white p-5">
            <p className="text-[22px] font-bold leading-tight">{spainDay(start)}</p>
            <p className="mt-1 text-[18px]">
              De <b>{spainTime(start)}</b> a <b>{spainTime(end)}</b> (hora de España)
              {ev.recurrence === "weekly" && <span className="text-mute"> · cada semana</span>}
            </p>
            <LocalTime start={start} end={end} />
            {ended && <p className="mt-3 text-[17px] font-semibold text-[#6b7080]">Esta clase ya ha terminado.</p>}
          </div>
          {ev.topic && (
            <div className="mt-4 rounded-[24px] bg-white p-5">
              <p className="text-[17px] font-bold">De qué vamos a hablar</p>
              <p className="mt-1 whitespace-pre-line text-[18px] leading-snug">{ev.topic}</p>
            </div>
          )}
          <div className="mt-4 flex flex-col gap-2 sm:flex-row">
            <Link href="/calendar" className="inline-flex min-h-[56px] items-center justify-center rounded-full bg-[#14161f] px-6 text-[18px] font-semibold text-white">
              Ya soy alumno: ir a la clase
            </Link>
            <Link href="/unete" className="inline-flex min-h-[56px] items-center justify-center rounded-full bg-[#ff6a1a] px-6 text-[18px] font-semibold text-white hover:bg-[#f25c0c]">
              Apuntarme a la escuela
            </Link>
          </div>
          <p className="mt-4 text-[16px] text-ink-2">{community.description}</p>
        </div>
      </div>
    </PublicShell>
  );
}
