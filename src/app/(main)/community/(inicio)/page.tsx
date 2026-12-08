import Link from "next/link";
import { rankView } from "@/lib/game/game-rank";
import CategoryManager from "@/components/community/CategoryManager";
import CommunitySidebar from "@/components/community/CommunitySidebar";
import PeopleRow from "@/components/community/PeopleRow";
import FeaturedPosts, { type Featured } from "@/components/community/FeaturedPosts";
import PostCard, { bgFor } from "@/components/community/PostCard";
import PostComposer from "@/components/community/PostComposer";
import Stories from "@/components/community/Stories";
import Quests from "@/components/rewards/Quests";
import { requireUser } from "@/lib/auth/auth";
import { db } from "@/lib/core/db";
import { cached } from "@/lib/core/memo";
import { levelFor } from "@/lib/rewards/levels";
import { isOnline, lastCommenters, listCategories, listPosts, timeAgo } from "@/lib/community/social";
import { excerpt, firstThumb } from "@/lib/core/text";
import { stories } from "@/lib/community/stories";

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
  // Todo lo que no depende de nada va a la vez (cada consulta no espera a la anterior).
  const [categories, { posts, hasMore }, myRank, counts, recent, storyList, top] = await Promise.all([
    listCategories(),
    listPosts(user.id, { categoryId: c || undefined, sort: s, page: p }),
    rankView(user.id),
    // Cuántas publicaciones tiene cada tema y quién ha entrado estos días (se guarda unos segundos)
    cached("cat-counts", 30_000, async () =>
      Object.fromEntries(
        (
          (await db.prepare("SELECT COALESCE(category_id, '') AS id, COUNT(*) AS n FROM posts GROUP BY category_id").all()) as {
            id: string;
            n: number;
          }[]
        ).map((r) => [r.id, r.n]),
      ),
    ),
    cached(
      "recent-people",
      30_000,
      async () =>
        (await db
          .prepare(
            "SELECT id, name, avatar, frame, last_seen_at FROM users WHERE last_seen_at >= datetime('now', '-3 days') ORDER BY last_seen_at DESC LIMIT 24",
          )
          .all()) as Recent[],
    ),
    stories(),
    p === 1 && !c ? listPosts(user.id, { sort: "top" }) : null,
  ]);
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  const commenters = await lastCommenters(posts.map((x) => x.id));
  const online = recent.filter((r) => isOnline(r.last_seen_at)).length;

  // Lo destacado (solo en la portada): primero lo fijado, luego lo que más gusta
  const featured: Featured[] =
    top
      ? top.posts
          .sort((a, b) => b.pinned - a.pinned)
          .slice(0, 8)
          .map((x) => ({
            id: x.id,
            title: x.title,
            text: excerpt(x.body, 200),
            thumb: firstThumb(x.body),
            bg: bgFor(x.id),
            pinned: !!x.pinned,
            ago: timeAgo(x.created_at),
            likes: x.likes,
            comments: x.comments,
            category: x.category_name ? `${x.category_emoji ?? ""} ${x.category_name}`.trim() : null,
            author: { id: x.user_id, name: x.user_name, avatar: x.user_avatar, frame: x.user_frame, level: levelFor(x.user_points) },
          }))
      : [];
  const topics = [{ id: "", name: "Todo", emoji: "✨", n: total }, ...categories.map((cat) => ({ id: cat.id, name: cat.name, emoji: cat.emoji || "💬", n: counts[cat.id] ?? 0 }))];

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
    <div className="game-light mx-auto max-w-[1120px] space-y-7">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[13px] font-semibold uppercase tracking-[.22em] text-[#0a84ff]">Comunidad</p>
          <h1 className="mt-1 text-[36px] font-bold tracking-[-0.03em] sm:text-[44px]">Lo que pasa en la escuela</h1>
        </div>
        <span className="flex items-center gap-2 rounded-full bg-white px-4 py-2 text-[14px] font-medium text-ink-2 shadow-[0_1px_3px_rgba(0,0,0,.06)] ring-1 ring-black/5">
          <span className="h-2.5 w-2.5 rounded-full bg-[#30d158] shadow-[0_0_10px_#30d158]" /> {online} {online === 1 ? "conectado" : "conectados"} ahora
        </span>
      </div>

      {featured.length > 0 && <FeaturedPosts posts={featured} />}

      {/* Historias: noticias de la escuela y lo que ha compartido cada uno */}
      <section className="rounded-[28px] bg-white px-5 py-4 shadow-[0_1px_3px_rgba(0,0,0,.06)] ring-1 ring-black/5">
        <h2 className="mb-2 text-[20px] font-bold tracking-[-0.01em]">Novedades</h2>
        <Stories stories={storyList} me={{ name: user.name, avatar: user.avatar }} />
      </section>

      <div className="grid gap-7 lg:grid-cols-[minmax(0,1fr)_330px]">
        <div className="min-w-0 space-y-5">
          <PostComposer user={user} categories={categories} isAdmin={isAdmin} defaultCategory={c || undefined} />

          {/* Temas (pestañas de biblioteca) y orden */}
          <div className="space-y-4">
            <div className="flex items-end gap-6 overflow-x-auto border-b border-black/10 [scrollbar-width:none]">
              {topics.map((t) => (
                <Link
                  key={t.id || "all"}
                  href={href({ c: t.id, p: 1 })}
                  scroll={false}
                  className={`relative flex shrink-0 items-center gap-1.5 pb-3 text-[16px] font-semibold transition ${c === t.id ? "text-ink" : "text-mute hover:text-ink"}`}
                >
                  <span>{t.emoji}</span> {t.name}
                  <span className="text-[13px] text-mute">{t.n}</span>
                  {c === t.id && <span className="absolute inset-x-0 -bottom-px h-[3px] rounded-full bg-[#0a84ff] shadow-[0_0_12px_rgba(10,132,255,.6)]" />}
                </Link>
              ))}
              {isAdmin && (
                <span className="mb-2 shrink-0">
                  <CategoryManager categories={categories} />
                </span>
              )}
            </div>
            <div className="flex w-fit gap-1 rounded-full bg-black/[.05] p-1 text-[14px]">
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
              Aún no hay publicaciones aquí. ¡Sé el primero en compartir algo!
            </div>
          ) : (
            posts.map((post) => (
              <PostCard key={post.id} post={post} viewerId={user.id} commenters={commenters[post.id] ?? []} />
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

        <aside className="hidden space-y-5 lg:block">
          {/* Tu pasaporte: tu nivel */}
          <Link
            href="/juego/pasaporte"
            className="group flex items-center gap-4 rounded-[26px] bg-white/85 p-5 shadow-[0_1px_2px_rgba(0,0,0,.04),0_10px_30px_rgba(0,0,0,.05)] ring-1 ring-black/[.04] backdrop-blur-xl transition hover:shadow-[0_22px_50px_rgba(0,0,0,.1)]"
          >
            <div
              className="grid h-[76px] w-[76px] shrink-0 place-items-center rounded-[22px] text-white shadow-[0_10px_24px_-8px_rgba(0,0,0,.35)] transition duration-500 group-hover:-rotate-3 group-hover:scale-105"
              style={{ background: `radial-gradient(circle at 30% 20%, ${myRank.color}, #101633 90%)` }}
            >
              <span className="text-center leading-none">
                <span className="block text-[10px] font-bold uppercase tracking-[.2em] opacity-75">Nivel</span>
                <span className="block text-[32px] font-black tabular-nums tracking-[-0.04em]">{String(myRank.level).padStart(2, "0")}</span>
              </span>
            </div>
            <div className="min-w-0">
              <p className="text-[12px] font-semibold uppercase tracking-[.18em] text-[#0071e3]">Tu pasaporte</p>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-black/[.08]">
                <span className="block h-full rounded-full" style={{ width: `${myRank.pct}%`, background: myRank.color }} />
              </div>
              <p className="mt-1.5 text-[13px] text-ink-2">{myRank.top ? "Has llegado al nivel más alto." : `Te faltan ${myRank.left === 1 ? "1 punto" : `${myRank.left} puntos`} para el ${myRank.next}.`}</p>
            </div>
          </Link>

          {recent.length > 0 && (
            <div className="rounded-[26px] bg-white/85 p-5 shadow-[0_1px_2px_rgba(0,0,0,.04),0_10px_30px_rgba(0,0,0,.05)] ring-1 ring-black/[.04] backdrop-blur-xl">
              <h3 className="mb-3 font-bold">Por aquí estos días</h3>
              <PeopleRow
                people={recent.slice(0, 12).map((r) => ({ id: r.id, name: r.name, avatar: r.avatar, frame: r.frame, online: isOnline(r.last_seen_at) }))}
                compact
              />
            </div>
          )}

          <Quests compact />
          <CommunitySidebar isAdmin={isAdmin} />
        </aside>
      </div>
    </div>
  );
}
