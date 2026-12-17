import Link from "next/link";
import PageTitle from "@/components/layout/PageTitle";
import { notFound } from "next/navigation";
import Avatar from "@/components/ui/Avatar";
import Cromo from "@/components/rewards/Cromo";
import { requireUser } from "@/lib/auth/auth";
import { getAlbum } from "@/lib/rewards/cards";
import { db } from "@/lib/core/db";
import { levelFor, levelName as rankLabel } from "@/lib/rewards/levels";
import { formatDate } from "@/lib/core/site";
import { getMember, isOnline, memberPhone, timeAgo } from "@/lib/community/social";
import { ACHIEVEMENTS, earnedAchievements, streakOf } from "@/lib/rewards/achievements";
import { TIER } from "@/lib/rewards/tiers";
import { whatsappLink } from "@/lib/community/whatsapp";
import { EmojiIcon } from "@/components/ui/EmojiText";
import Bola from "@/components/ui/Bola";

export default async function MemberPage({ params }: PageProps<"/members/[id]">) {
  const { id } = await params;
  const me = await requireUser();
  const m = await getMember(id);
  if (!m) notFound();
  const level = levelFor(m.points);
  const levelName = rankLabel(level);
  const [album, phone] = await Promise.all([getAlbum(m.id), memberPhone(m.id)]);
  const unlocked = album.filter((c) => c.unlocked_id);
  const posts = (await db
    .prepare("SELECT id, title, created_at FROM posts WHERE user_id = ? ORDER BY created_at DESC LIMIT 5")
    .all(m.id)) as { id: string; title: string; created_at: string }[];
  const counts = (await db
    .prepare(
      `SELECT (SELECT COUNT(*) FROM posts WHERE user_id = ?) AS posts, (SELECT COUNT(*) FROM comments WHERE user_id = ?) AS comments`,
    )
    .get(m.id, m.id)) as { posts: number; comments: number };
  const online = isOnline(m.last_seen_at);
  const earned = new Set((await earnedAchievements(m.id)).map((e) => e.code));
  const badges = ACHIEVEMENTS.filter((a) => earned.has(a.code));
  const streak = (await streakOf(m.id)).current;

  return (
    <div className="space-y-6 max-sm:space-y-4">
      <Link href="/members" className="-mb-4 -mt-2 inline-flex min-h-12 items-center text-[15px] font-semibold text-[#0060c7] sm:hidden">
        ‹ Miembros
      </Link>
      <PageTitle eyebrow="Miembro" title={m.name} />
      <div className="grid gap-6 max-sm:gap-4 lg:grid-cols-[300px_1fr]">
        <aside className="h-fit rounded-2xl border border-line bg-white p-6 max-sm:p-4 text-center">
          <div className="flex justify-center">
            <Avatar user={m} size={128} level={level} online={online} link={false} />
          </div>
          <div className="mt-4 text-[15px] font-medium text-[#0071e3]">{levelName}</div>
          {m.bio && <p className="mt-3 whitespace-pre-wrap text-[15px] text-ink-2">{m.bio}</p>}
          <div className="mt-4 space-y-1 text-[14px] text-mute">
            {online ? (
              <div className="text-[#16a34a]">● En línea ahora</div>
            ) : (
              m.last_seen_at && <div>Activo {timeAgo(m.last_seen_at)}</div>
            )}
            <div className="max-sm:hidden">Se unió el {formatDate(m.created_at)}</div>
            {m.location && <div>{m.location}</div>}
            {streak > 0 && (
              <div className="font-medium text-[#e8590c]">
                <Bola name="o-racha" size={18} className="-my-1 mr-1 align-middle" />Racha de {streak} {streak === 1 ? "día" : "días"}
              </div>
            )}
          </div>
          {phone && m.id !== me.id && (
            <a
              href={whatsappLink(`¡Hola, ${m.name.split(" ")[0]}! Soy ${me.name.split(" ")[0]}, de IA para Vivir Mejor.`, phone)}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-5 block rounded-full bg-[#128c4a] px-4 py-3 max-sm:py-3.5 text-[16px] font-semibold text-white hover:bg-[#0f7a40]"
            >
              Envíame un mensaje
            </a>
          )}
          {phone && m.id === me.id && <p className="mt-5 rounded-2xl bg-page px-3 py-2 text-[13px] text-mute">Tus compañeros ven aquí el botón «Envíame un mensaje».</p>}
          <div className="mt-5 grid grid-cols-3 border-t border-line pt-4">
            <Stat n={m.points} label="Paúntos" />
            <Stat n={counts.posts} label="Publicaciones" />
            <Stat n={unlocked.length} label="Cromos" />
          </div>
          {m.id === me.id && (
            <Link href="/perfil" className="mt-5 block rounded-full border border-line py-2.5 max-sm:py-3.5 text-[15px] font-medium hover:bg-page">
              Editar mi perfil
            </Link>
          )}
        </aside>

        <div className="min-w-0 space-y-6 max-sm:space-y-4">
          <section className="rounded-2xl border border-line bg-white p-6 max-sm:p-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-lg font-bold">
                Logros{" "}
                <span className="font-normal text-mute">
                  {badges.length}/{ACHIEVEMENTS.length}
                </span>
              </h2>
              {m.id === me.id && (
                <Link href="/juego/objetivos/logros" className="text-[15px] font-medium text-[#0071e3] hover:underline max-sm:inline-flex max-sm:min-h-12 max-sm:shrink-0 max-sm:items-center">
                  Ver todos ›
                </Link>
              )}
            </div>
            {badges.length === 0 ? (
              <p className="text-[15px] text-mute">Aún no tiene logros.</p>
            ) : (
              <div className="flex flex-wrap gap-3">
                {badges.map((a) => (
                  <span
                    key={a.code}
                    title={`${a.name}: ${a.desc}`}
                    className="grid h-12 w-12 place-items-center rounded-full text-2xl"
                    style={{
                      background: TIER[a.tier].bg,
                      boxShadow: `0 0 0 2px ${TIER[a.tier].ring}`,
                    }}
                  >
                    <EmojiIcon emoji={a.emoji} size={34} fallback="logros" />
                  </span>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-line bg-white p-6 max-sm:p-4">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold">
                Álbum de cromos{" "}
                <span className="font-normal text-mute">
                  {unlocked.length}/{album.length}
                </span>
              </h2>
              <Link href={m.id === me.id ? "/album" : `/album/${m.id}`} className="text-[15px] font-medium text-[#0071e3] hover:underline max-sm:inline-flex max-sm:min-h-12 max-sm:shrink-0 max-sm:items-center">
                <span className="sm:hidden">Ver todo ›</span>
                <span className="max-sm:hidden">Ver álbum completo ›</span>
              </Link>
            </div>
            {unlocked.length === 0 ? (
              <p className="text-[15px] text-mute">Todavía no ha conseguido ningún cromo. Se consiguen al terminar cursos.</p>
            ) : (
              <div className="grid grid-cols-3 gap-4 sm:grid-cols-4 lg:grid-cols-5">
                {unlocked
                  .slice(-10)
                  .reverse()
                  .map((c) => (
                    <Cromo
                      key={c.id}
                      card={{
                        ...c,
                        level: c.level ?? undefined,
                      }}
                      size="sm"
                      interactive={false}
                    />
                  ))}
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-line bg-white p-6 max-sm:p-4">
            <h2 className="mb-3 text-lg font-bold">Actividad reciente</h2>
            {posts.length === 0 ? (
              <p className="text-[15px] text-mute">
                Aún no ha publicado nada
                {counts.comments ? `, pero lleva ${counts.comments} comentarios` : ""}.
              </p>
            ) : (
              <ul className="divide-y divide-line">
                {posts.map((p) => (
                  <li key={p.id}>
                    <Link prefetch={false} href={`/community/${p.id}`} className="flex items-center justify-between gap-3 py-2.5 max-sm:min-h-[50px] hover:underline">
                      <span className="truncate text-[15px] font-medium max-sm:line-clamp-2 max-sm:whitespace-normal">{p.title}</span>
                      <span className="shrink-0 text-[13px] text-mute">{timeAgo(p.created_at)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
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
