import Link from "next/link";
import { getCommunity } from "@/lib/courses/queries";
import { communityStats } from "@/lib/community/social";

/** Tarjeta de la derecha (como en Skool): portada, nombre, descripción y números. */
export default async function CommunitySidebar({ isAdmin }: { isAdmin: boolean }) {
  const c = await getCommunity();
  const s = await communityStats();
  return (
    <aside className="overflow-hidden rounded-[26px] bg-white/85 ring-1 ring-black/[.04] shadow-[0_1px_2px_rgba(0,0,0,.04),0_10px_30px_rgba(0,0,0,.05)] backdrop-blur-xl">
      {c.about_media && !/youtu|vimeo|loom/.test(c.about_media) ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img loading="lazy" decoding="async" src={c.about_media} alt="" className="aspect-[16/9] w-full object-cover" />
      ) : c.avatar ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img loading="lazy" decoding="async" src={c.avatar} alt="" className="aspect-[16/9] w-full bg-gradient-to-br from-[#eef3fb] to-[#f5f0fa] object-contain p-6" />
      ) : null}
      <div className="p-5">
        <h2 className="text-lg font-bold">{c.name}</h2>
        {c.description && <p className="mt-2 text-[15px] leading-snug text-ink-2">{c.description}</p>}
        <div className="mt-4 grid grid-cols-3 border-y border-line py-3 text-center">
          <Stat n={s.members} label="Miembros" />
          <Stat n={s.online} label="En línea" />
          <Stat n={s.admins} label={s.admins === 1 ? "Admin" : "Admins"} />
        </div>
        <Link href="/members" className="mt-4 block rounded-full bg-ink text-white py-2.5 text-center text-[15px] font-semibold hover:bg-ink/85">
          {isAdmin ? "Invitar gente" : "Ver miembros"}
        </Link>
      </div>
    </aside>
  );
}

function Stat({ n, label }: { n: number; label: string }) {
  return (
    <div>
      <div className="text-lg font-bold">{n}</div>
      <div className="text-xs text-mute">{label}</div>
    </div>
  );
}
