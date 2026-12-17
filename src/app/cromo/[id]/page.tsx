import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Cromo from "@/components/rewards/Cromo";
import PublicShell from "@/components/layout/PublicShell";
import ShareButtons from "@/components/ui/ShareButtons";
import { getCurrentUser } from "@/lib/auth/auth";
import { getUnlocked } from "@/lib/rewards/cards";
import { getCommunity } from "@/lib/courses/queries";
import { formatDate, siteUrl } from "@/lib/core/site";

export async function generateMetadata({ params }: PageProps<"/cromo/[id]">): Promise<Metadata> {
  const c = await getUnlocked((await params).id);
  if (!c) return {};
  const title = `${c.user_name} ha conseguido el cromo «${c.name}»`;
  const description = `Cromo · ${c.course_title ?? "Cromo especial"} · ${(await getCommunity()).name}`;
  return { title, description, openGraph: { title, description }, twitter: { card: "summary_large_image", title, description } };
}

export default async function CromoPage({ params }: PageProps<"/cromo/[id]">) {
  const c = await getUnlocked((await params).id);
  if (!c) notFound();
  const me = await getCurrentUser();
  const isOwner = me?.id === c.user_id;
  const community = await getCommunity();
  const url = `${await siteUrl()}/cromo/${c.unlocked_id}`;

  return (
    <PublicShell claro>
      <div className="grid items-center gap-10 md:grid-cols-[minmax(0,340px)_1fr]">
        <div className="mx-auto w-full max-w-[340px]">
          <Cromo size="lg" card={{ ...c, subtitle: c.course_title ?? "Cromo especial" }} />
        </div>
        <div>
          <p className="text-[20px] font-medium leading-tight text-[#6b7080] sm:text-[24px]">Cromo del álbum</p>
          <h1 className="mt-1 text-[32px] font-extrabold leading-[1.1] tracking-[-0.02em] text-[#14161f] sm:text-[44px]">
            {isOwner ? "¡Has conseguido" : `¡${c.user_name} ha conseguido`} el cromo «{c.name}»!
          </h1>
          <p className="mt-3 text-[17px] text-ink-2">
            {c.course_title && c.earned_at ? (
              <>
                Por terminar el curso <b>{c.course_title}</b> en {community.name}
              </>
            ) : c.course_title ? (
              <>Del curso <b>{c.course_title}</b> en {community.name}</>
            ) : (
              <>Un cromo especial de {community.name}</>
            )}
            , el {formatDate(c.unlocked_at)}.
          </p>

          {isOwner ? (
            <div className="mt-6 max-w-sm rounded-[28px] bg-white p-6 max-sm:rounded-[24px] max-sm:p-5">
              <p className="mb-3 text-[19px] font-bold">Compártelo</p>
              <ShareButtons url={url} text={`¡He conseguido el cromo «${c.name}» en ${community.name}!`} />
              {c.course_id && c.earned_at && (
                <Link href={`/certificado/${c.unlocked_id}`} className="mt-3 inline-flex min-h-[52px] w-full items-center justify-center rounded-full bg-[#f2f2f6] px-6 text-[17px] font-semibold text-ink hover:bg-[#e8e8ee]">
                  Ver mi certificado
                </Link>
              )}
            </div>
          ) : (
            <div className="mt-8 rounded-[28px] bg-white p-6 max-sm:rounded-[24px] max-sm:p-5">
              <p className="text-[20px] font-bold leading-snug">¿Tú también quieres aprender a usar la IA para vivir mejor?</p>
              <p className="mt-1 text-[17px] text-ink-2">{community.description}</p>
              <Link href="/login" className="mt-5 inline-flex min-h-[56px] w-full items-center justify-center rounded-full bg-[#ff6a1a] px-6 text-[18px] font-semibold text-white hover:bg-[#f25c0c] sm:w-auto">
                Únete a la comunidad
              </Link>
            </div>
          )}
        </div>
      </div>
    </PublicShell>
  );
}
