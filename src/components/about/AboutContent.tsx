import VideoPlayer from "@/components/courses/VideoPlayer";
import type { Community } from "@/lib/courses/queries";
import { communityStats } from "@/lib/community/social";
import { toEmbed } from "@/lib/courses/video";
import { getOwnerName } from "@/lib/rewards/cards";

/** Contenido de «Acerca de»: lo ven los miembros y también los visitantes en /unete. */
export default async function AboutContent({ c, action }: { c: Community; action?: React.ReactNode }) {
  const s = await communityStats();
  const isVideo = !!c.about_media && !c.about_media.match(/\.(png|jpe?g|webp|gif|avif)$/i) && !!toEmbed(c.about_media);
  return (
    <article className="rounded-2xl border border-line bg-white p-6">
      <h1 className="mb-4 text-[26px] font-bold leading-tight">{c.name}</h1>
      {c.about_media &&
        (isVideo ? (
          <VideoPlayer url={c.about_media} />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={c.about_media} alt="" className="aspect-video w-full rounded-xl object-cover" />
        ))}
      <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2 text-[15px] text-ink-2">
        <span>🔒 Privada</span>
        <span>👥 {s.members} miembros</span>
        {c.price_text && <span>🏷️ {c.price_text}</span>}
        <span>👤 Creada por {await getOwnerName()}</span>
        {action && <span className="ml-auto">{action}</span>}
      </div>
      {c.description && <p className="mt-5 text-[17px] font-medium leading-snug">{c.description}</p>}
      {c.about_html ? (
        <div className="prose-lesson mt-4" dangerouslySetInnerHTML={{ __html: c.about_html }} />
      ) : null}
    </article>
  );
}
