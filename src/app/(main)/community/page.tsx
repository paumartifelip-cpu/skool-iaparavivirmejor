import Link from "next/link";
import PlayerCardView from "@/components/club/PlayerCardView";
import CategoryManager from "@/components/community/CategoryManager";
import CategoryRow from "@/components/community/CategoryRow";
import CommunitySidebar from "@/components/community/CommunitySidebar";
import MiniLeaderboard from "@/components/community/MiniLeaderboard";
import PeopleRow from "@/components/community/PeopleRow";
import PostCard from "@/components/community/PostCard";
import PostComposer from "@/components/community/PostComposer";
import Quests from "@/components/Quests";
import { requireUser } from "@/lib/auth";
import { TIERS } from "@/lib/card-designs";
import { db } from "@/lib/db";
import { cached } from "@/lib/memo";
import { mediasOf, playerCard } from "@/lib/player-card";
import { getCommunity } from "@/lib/queries";
import { isOnline, lastCommenters, listCategories, listPosts } from "@/lib/social";
import { lastWeekStar, settleStar, weeklyRewardState } from "@/lib/weekly";

const SORTS = [
  { key: "", label: "Actividad" },
  { key: "new", label: "Nuevas" },
  { key: "top", label: "Más gustadas" },
];

type Recent = { id: string; name: string; avatar: string | null; frame: string | null; last_seen_at: string | null };

export default async function CommunityPage({ searchParams }: PageProps<"/community">) {
  const user = await requireUser();
  const isAdmin = user.role === "admin";
  const sp = await searchParams;
  const c = typeof sp.c === "string" ? sp.c : "";
  const s = typeof sp.s === "string" ? sp.s : "";
  const p = Math.max(1, Number(sp.p) || 1);
  settleStar();
  const categories = listCategories();
  const { posts, hasMore } = listPosts(user.id, { categoryId: c || undefined, sort: s, page: p });
  const commenters = lastCommenters(posts.map((x) => x.id));
  const medias = mediasOf(posts.map((x) => x.user_id));
  const community = getCommunity();
  const star = lastWeekStar();
  const starCard = star ? playerCard(star.user_id) : null;
  const me = playerCard(user.id)!;
  const weekly = weeklyRewardState(user.id);
  const nextTier = Object.values(TIERS).find((t) => t.min > me.media);

  // Cuántas publicaciones tiene cada tema y quién ha entrado estos días (se guarda unos segundos)
  const counts = cached("cat-counts", 30_000, () =>
    Object.fromEntries(
      (db.prepare("SELECT COALESCE(category_id, '') AS id, COUNT(*) AS n FROM posts GROUP BY category_id").all() as { id: string; n: number }[]).map((r) => [r.id, r.n]),
    ),
  );
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  const recent = cached("recent-people", 30_000, () =>
    db
      .prepare("SELECT id, name, avatar, frame, last_seen_at FROM users WHERE last_seen_at >= datetime('now', '-3 days') ORDER BY last_seen_at DESC LIMIT 24")
      .all() as Recent[],
  );
  const recentMedias = mediasOf(recent.map((r) => r.id));
  const online = recent.filter((r) => isOnline(r.last_seen_at)).length;

  const href = (o: { c?: string; s?: string; p?: number }) => {
    const q = new URLSearchParams();
    const cc = o.c ?? c;
    const ss = o.s ?? s;
    if (cc) q.set("c", cc);
    if (ss) q.set("s", ss);
    if (o.p && o.p > 1) q.set("p", String(o.p));
    const str = q.toString();
    return str ? `/community?${str}` : "/community";
  };

  return (
    <div className="space-y-9">
      {/* Lo destacado: alumno de la semana (o bienvenida) y tu carta */}
      <section className="grid gap-5 lg:grid-cols-[1.65fr_1fr]">
        {star && starCard ? (
          <Link
            href={`/members/${star.user_id}`}
            className="group relative flex min-h-[300px] overflow-hidden rounded-[32px] bg-[radial-gradient(circle_at_75%_30%,rgba(255,215,106,.35),transparent_55%),linear-gradient(160deg,#1c1c1e,#000)] text-white shadow-[0_30px_60px_-20px_rgba(0,0,0,.45)]"
          >
            <div className="relative z-10 flex max-w-[60%] flex-col justify-center p-8 sm:p-10">
              <p className="text-[13px] font-semibold uppercase tracking-[.22em] text-[#ffd76a]">⭐ Alumno de la semana</p>
              <h1 className="mt-3 text-[38px] font-bold leading-[1.02] tracking-[-0.035em] sm:text-[50px]">{star.name}</h1>
              <p className="mt-3 text-[16px] leading-relaxed text-white/70">
                Fue quien más aprendió la semana pasada: {star.coins} monedas. ¿Te animas a quitarle el puesto?
              </p>
              <span className="mt-6 inline-flex w-fit items-center gap-2 rounded-full bg-white px-6 py-2.5 text-[15px] font-semibold text-black transition group-hover:scale-[1.03]">
                Ver su perfil <span aria-hidden>›</span>
              </span>
            </div>
            <div className="absolute right-[6%] top-1/2 -translate-y-1/2 rotate-[6deg] transition duration-500 group-hover:rotate-0 group-hover:scale-105">
              <PlayerCardView card={starCard} size="sm" interactive={false} />
            </div>
          </Link>
        ) : (
          <div className="relative flex min-h-[300px] overflow-hidden rounded-[32px] bg-[radial-gradient(circle_at_80%_20%,#64d2ff,transparent_50%),linear-gradient(140deg,#0071e3,#3a1c9b)] p-8 text-white shadow-[0_30px_60px_-20px_rgba(0,80,200,.45)] sm:p-10">
            <div className="flex max-w-[560px] flex-col justify-center">
              <p className="text-[13px] font-semibold uppercase tracking-[.22em] text-white/70">Bienvenido a la comunidad</p>
              <h1 className="mt-3 text-[38px] font-bold leading-[1.02] tracking-[-0.035em] sm:text-[50px]">{community.name}</h1>
              {community.description && <p className="mt-3 text-[17px] text-white/80">{community.description}</p>}
            </div>
          </div>
        )}

        <Link
          href="/juego/carta"
          className="group relative flex items-center gap-5 overflow-hidden rounded-[32px] bg-white/85 p-6 shadow-[0_1px_2px_rgba(0,0,0,.04),0_10px_30px_rgba(0,0,0,.05)] ring-1 ring-black/[.04] backdrop-blur-xl transition hover:shadow-[0_22px_50px_rgba(0,0,0,.1)]"
        >
          <div className="shrink-0 transition duration-500 group-hover:-rotate-3 group-hover:scale-105">
            <PlayerCardView card={me} size="xs" interactive={false} />
          </div>
          <div className="min-w-0">
            <p className="text-[13px] font-semibold uppercase tracking-[.18em] text-[#0071e3]">Tu carta</p>
            <p className="mt-1 text-[34px] font-bold leading-none tracking-[-0.03em]">
              {me.media} <span className="text-[17px] font-semibold text-mute">{TIERS[me.tier].name}</span>
            </p>
            <p className="mt-2 text-[14px] text-ink-2">{nextTier ? `Te faltan ${nextTier.min - me.media} para ${nextTier.name}.` : "Estás en lo más alto."}</p>
            {weekly.available ? (
              <span className="mt-3 inline-flex rounded-full bg-[#ff9f0a] px-3 py-1 text-[13px] font-semibold text-white">🎁 Tienes recompensas esperando</span>
            ) : (
              <span className="mt-3 inline-block text-[14px] font-semibold text-[#0071e3]">Ver mi carta ›</span>
            )}
          </div>
        </Link>
      </section>

      {/* Quién está por aquí */}
      {recent.length > 0 && (
        <section>
          <div className="flex items-baseline justify-between">
            <h2 className="text-[22px] font-bold tracking-[-0.01em]">Ahora en la escuela</h2>
            <span className="flex items-center gap-1.5 text-[14px] text-mute">
              <span className="h-2 w-2 rounded-full bg-[#30d158]" /> {online} conectados
            </span>
          </div>
          <PeopleRow
            people={recent.map((r) => ({ id: r.id, name: r.name, avatar: r.avatar, frame: r.frame, online: isOnline(r.last_seen_at), media: recentMedias.get(r.id)?.media ?? null }))}
          />
        </section>
      )}

      {/* Temas */}
      <section>
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-[22px] font-bold tracking-[-0.01em]">Temas</h2>
          {isAdmin && <CategoryManager categories={categories} />}
        </div>
        <CategoryRow
          tiles={[
            { id: "", name: "Todo", emoji: "✨", posts: total, href: href({ c: "", p: 1 }), active: !c },
            ...categories.map((cat) => ({ id: cat.id, name: cat.name, emoji: cat.emoji || "💬", posts: counts[cat.id] ?? 0, href: href({ c: cat.id, p: 1 }), active: c === cat.id })),
          ]}
        />
      </section>

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="min-w-0 space-y-5">
          <PostComposer user={user} categories={categories} isAdmin={isAdmin} defaultCategory={c || undefined} />

          <div className="flex items-center justify-between gap-3">
            <h2 className="text-[22px] font-bold tracking-[-0.01em]">{c ? (categories.find((x) => x.id === c)?.name ?? "Publicaciones") : "Publicaciones"}</h2>
            <div className="flex gap-1 rounded-full bg-black/[.05] p-1 text-[14px]">
              {SORTS.map((o) => (
                <Link
                  key={o.key}
                  href={href({ s: o.key, p: 1 })}
                  scroll={false}
                  className={`rounded-full px-3.5 py-1.5 font-medium transition ${s === o.key ? "bg-white text-ink shadow-[0_2px_8px_rgba(0,0,0,.1)]" : "text-ink-2 hover:text-ink"}`}
                >
                  {o.label}
                </Link>
              ))}
            </div>
          </div>

          {posts.length === 0 ? (
            <div className="rounded-[26px] bg-white/70 p-12 text-center text-mute ring-1 ring-black/[.04]">
              <div className="mb-2 text-5xl">💬</div>
              Aún no hay publicaciones aquí. ¡Sé el primero en escribir algo!
            </div>
          ) : (
            posts.map((post) => (
              <PostCard key={post.id} post={post} viewerId={user.id} commenters={commenters[post.id] ?? []} media={medias.get(post.user_id)} />
            ))
          )}

          {(p > 1 || hasMore) && (
            <div className="flex justify-center gap-3 pt-2 text-[15px]">
              {p > 1 && (
                <Link href={href({ p: p - 1 })} className="rounded-full bg-white/80 px-5 py-2.5 font-medium text-ink-2 ring-1 ring-black/[.05] hover:bg-white">
                  ‹ Anteriores
                </Link>
              )}
              {hasMore && (
                <Link href={href({ p: p + 1 })} className="rounded-full bg-white/80 px-5 py-2.5 font-medium text-ink-2 ring-1 ring-black/[.05] hover:bg-white">
                  Más publicaciones ›
                </Link>
              )}
            </div>
          )}
        </div>

        <div className="hidden space-y-5 lg:block">
          <Quests compact />
          <MiniLeaderboard />
          <CommunitySidebar isAdmin={isAdmin} />
        </div>
      </div>
    </div>
  );
}
