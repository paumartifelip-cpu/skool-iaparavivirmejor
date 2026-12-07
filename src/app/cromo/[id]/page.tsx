import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Cromo from "@/components/rewards/Cromo";
import { RARITY } from "@/lib/rewards/rarity";
import PublicShell from "@/components/layout/PublicShell";
import ShareButtons from "@/components/ui/ShareButtons";
import { getCurrentUser } from "@/lib/auth/auth";
import { getUnlocked } from "@/lib/rewards/cards";
import { getCommunity } from "@/lib/courses/queries";
import { formatDate, siteUrl } from "@/lib/core/site";

export async function generateMetadata({ params }: PageProps<"/cromo/[id]">): Promise<Metadata> {
  const c = await getUnlocked((await params).id);
  if (!c) return {};
  const title = `${c.user_name} ha conseguido el personaje «${c.name}»`;
  const description = `${RARITY[c.rarity]?.label ?? ""} · ${c.course_title ?? "Personaje especial"} · ${(await getCommunity()).name}`;
  return { title, description, openGraph: { title, description }, twitter: { card: "summary_large_image", title, description } };
}

export default async function CromoPage({ params }: PageProps<"/cromo/[id]">) {
  const c = await getUnlocked((await params).id);
  if (!c) notFound();
  const me = await getCurrentUser();
  const isOwner = me?.id === c.user_id;
  const community = await getCommunity();
  const r = RARITY[c.rarity] ?? RARITY.comun;
  const url = `${await siteUrl()}/cromo/${c.unlocked_id}`;

  return (
    <PublicShell>
      <div className="grid items-center gap-10 md:grid-cols-[minmax(0,340px)_1fr]">
        <div className="mx-auto w-full max-w-[340px]">
          <Cromo size="lg" card={{ ...c, holo: !!c.holo_at, subtitle: c.course_title ?? "Personaje especial" }} />
        </div>
        <div>
          <span className="inline-block rounded-full px-3 py-1 text-sm font-bold" style={{ color: r.text, background: r.glow }}>
            {"✦".repeat(r.gems)} Personaje {r.label.toLowerCase()}
          </span>
          <h1 className="mt-4 text-[34px] font-bold leading-tight">
            {isOwner ? "¡Has conseguido" : `¡${c.user_name} ha conseguido`} el personaje «{c.name}»!
          </h1>
          <p className="mt-3 text-[17px] text-ink-2">
            {c.course_title && c.earned_at ? (
              <>
                Por terminar el curso <b>{c.course_title}</b> en {community.name}
              </>
            ) : c.course_title ? (
              <>Del curso <b>{c.course_title}</b> en {community.name}</>
            ) : (
              <>Un personaje especial de {community.name}</>
            )}
            , el {formatDate(c.unlocked_at)}.
          </p>

          {isOwner ? (
            <div className="mt-6 max-w-sm">
              <p className="mb-2 font-bold">Compártelo</p>
              <ShareButtons url={url} text={`¡He conseguido el personaje «${c.name}» en ${community.name}! 🎴`} />
              {c.course_id && c.earned_at && (
                <Link href={`/certificado/${c.unlocked_id}`} className="mt-3 block text-center font-medium underline">
                  🎓 Ver mi certificado
                </Link>
              )}
            </div>
          ) : (
            <div className="mt-8 rounded-2xl border border-line bg-white p-6">
              <p className="text-[17px] font-bold">¿Tú también quieres aprender a usar la IA para vivir mejor?</p>
              <p className="mt-1 text-ink-2">{community.description}</p>
              <Link href="/login" className="mt-4 inline-block rounded-full bg-ink text-white px-5 py-3 font-semibold">
                Únete a la comunidad
              </Link>
            </div>
          )}
        </div>
      </div>
    </PublicShell>
  );
}
