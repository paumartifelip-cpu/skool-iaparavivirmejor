import Link from "next/link";
import VideoPlayer from "@/components/courses/VideoPlayer";
import type { Community } from "@/lib/courses/queries";
import { communityStats } from "@/lib/community/social";
import { toEmbed } from "@/lib/courses/video";
import { getOwnerName } from "@/lib/rewards/cards";

const glass = "rounded-[28px] bg-white/80 ring-1 ring-black/[.05] shadow-[0_1px_2px_rgba(0,0,0,.04),0_14px_40px_rgba(0,0,0,.06)] backdrop-blur-xl";

/** «Acerca de» como la ficha de un juego en la consola: portada grande con el nombre encima y, debajo, cristal claro. */
export default async function AboutContent({ c, isAdmin, action }: { c: Community; isAdmin: boolean; action?: React.ReactNode }) {
  const [s, owner] = await Promise.all([communityStats(), getOwnerName()]);
  const isVideo = !!c.about_media && !c.about_media.match(/\.(png|jpe?g|webp|gif|avif)$/i) && !!toEmbed(c.about_media);
  const cover = c.about_media && !isVideo ? c.about_media : c.avatar;

  return (
    <div className="space-y-6">
      <section className="relative isolate overflow-hidden rounded-[32px] bg-[#0b1020] shadow-[0_30px_80px_-30px_rgba(10,20,60,.55)]">
        {cover && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={cover} alt="" className="absolute inset-0 -z-10 h-full w-full object-cover object-[center_30%]" />
        )}
        <div className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,rgba(5,8,20,.88)_0%,rgba(5,8,20,.55)_45%,rgba(5,8,20,0)_80%),linear-gradient(0deg,rgba(5,8,20,.7),transparent_55%)]" />
        <div className="flex min-h-[380px] max-sm:min-h-[330px] flex-col justify-end gap-4 max-sm:gap-2.5 max-sm:p-5 p-7 text-white sm:min-h-[440px] sm:p-10">
          <p className="text-[13px] font-semibold uppercase tracking-[.22em] text-white/75 max-sm:hidden">Acerca de · Comunidad privada</p>
          <h1 className="max-w-[640px] text-[36px] font-bold leading-[1.05] tracking-[-0.03em] sm:text-[52px]">{c.name}</h1>
          {c.description && <p className="max-w-[520px] text-[17px] leading-snug text-white/85">{c.description}</p>}
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <Link
              href="/community"
              className="rounded-full bg-[rgb(255,255,255)] max-sm:min-h-[50px] max-sm:w-full max-sm:py-3.5 max-sm:text-center px-6 py-3 text-[16px] font-semibold text-[#0a0d1c] shadow-[0_10px_30px_-8px_rgba(255,255,255,.45)] transition hover:bg-[rgb(229,229,234)]"
            >
              <span className="max-sm:hidden">▶ </span>Ir a la comunidad
            </Link>
            <Link href="/members" className="rounded-full bg-white/15 max-sm:min-h-[50px] max-sm:w-full max-sm:py-3.5 max-sm:text-center px-5 py-3 text-[16px] font-semibold text-white ring-1 ring-white/25 backdrop-blur-md transition hover:bg-white/25">
              {isAdmin ? "Invitar gente" : "Ver miembros"}
            </Link>
            {action && <span className="text-ink sm:ml-auto">{action}</span>}
          </div>
        </div>
      </section>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Tile n={s.members} label="Miembros" />
        <Tile n={s.online} label="En línea" dot />
        <Tile n={s.admins} label={s.admins === 1 ? "Admin" : "Admins"} />
        <div className={`${glass} flex flex-col justify-center px-5 py-4`}>
          <div className="text-[12px] font-semibold uppercase tracking-[.16em] max-sm:normal-case max-sm:tracking-normal text-[#0a84ff]">Creada por</div>
          <div className="mt-1 truncate max-sm:whitespace-normal text-[18px] font-bold">{owner || "—"}</div>
          {c.price_text && <div className="mt-0.5 text-[13px] text-mute">🏷️ {c.price_text}</div>}
        </div>
      </div>

      {isVideo && c.about_media && (
        <section className={`${glass} p-3 sm:p-4`}>
          <p className="px-2 pb-3 pt-1 text-[13px] font-semibold uppercase tracking-[.22em] text-[#0a84ff]">Vídeo de presentación</p>
          <div className="overflow-hidden rounded-[20px]">
            <VideoPlayer url={c.about_media} />
          </div>
        </section>
      )}

      {c.about_html && (
        <section className={`${glass} p-6 sm:p-8`}>
          <p className="text-[13px] font-semibold uppercase tracking-[.22em] text-[#0a84ff]">Qué vas a encontrar</p>
          <div className="prose-lesson mt-3" dangerouslySetInnerHTML={{ __html: c.about_html }} />
        </section>
      )}
    </div>
  );
}

function Tile({ n, label, dot }: { n: number; label: string; dot?: boolean }) {
  return (
    <div className={`${glass} px-5 py-4`}>
      <div className="flex items-center gap-2 text-[30px] font-bold leading-none tracking-[-0.02em]">
        {dot && <span className="h-2.5 w-2.5 rounded-full bg-[#34c759] shadow-[0_0_10px_#34c759]" />}
        {n}
      </div>
      <div className="mt-1.5 text-[13px] font-medium text-mute">{label}</div>
    </div>
  );
}
