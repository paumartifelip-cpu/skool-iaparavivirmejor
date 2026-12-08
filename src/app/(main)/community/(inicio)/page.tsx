import Link from "next/link";
import CategoryManager from "@/components/community/CategoryManager";
import PostCard from "@/components/community/PostCard";
import PostComposer from "@/components/community/PostComposer";
import { requireUser } from "@/lib/auth/auth";
import { db } from "@/lib/core/db";
import { cached } from "@/lib/core/memo";
import { lastCommenters, listCategories, listPosts } from "@/lib/community/social";

/**
 * Comunidad, en sencillo: escribir, elegir tema y leer. Una sola columna, sin destacados, historias ni barra lateral
 * (esos componentes siguen en src/components/community por si se quieren recuperar).
 */
export default async function CommunityPage({ searchParams }: PageProps<"/community">) {
  const user = await requireUser();
  const isAdmin = user.role === "admin";
  const sp = await searchParams;
  const c = typeof sp.c === "string" ? sp.c : "";
  const p = Math.max(1, Number(sp.p) || 1);
  const [categories, { posts, hasMore }, counts] = await Promise.all([
    listCategories(),
    listPosts(user.id, { categoryId: c || undefined, page: p }),
    // Cuántas publicaciones tiene cada tema (se guarda unos segundos)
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
  ]);
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  const commenters = await lastCommenters(posts.map((x) => x.id));
  const topics = [{ id: "", name: "Todo", emoji: "", n: total }, ...categories.map((cat) => ({ id: cat.id, name: cat.name, emoji: cat.emoji || "", n: counts[cat.id] ?? 0 }))];

  const href = (o: { c?: string; p?: number }) => {
    const q = new URLSearchParams();
    const cc = o.c ?? c;
    if (cc) q.set("c", cc);
    if (o.p && o.p > 1) q.set("p", String(o.p));
    const str = q.toString();
    return str ? `/community?${str}` : "/community";
  };

  return (
    <div className="game-light mx-auto max-w-[760px] space-y-5">
      <h1 className="text-[30px] font-bold tracking-[-0.03em] sm:text-[34px]">Comunidad</h1>

      <PostComposer user={user} categories={categories} isAdmin={isAdmin} defaultCategory={c || undefined} />

      {/* Temas */}
      <div className="flex items-center gap-2 overflow-x-auto [scrollbar-width:none]">
        {topics.map((t) => (
          <Link
            key={t.id || "all"}
            href={href({ c: t.id, p: 1 })}
            scroll={false}
            className={`flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-[15px] font-medium transition ${
              c === t.id ? "bg-ink text-white" : "bg-white text-ink-2 ring-1 ring-black/[.08] hover:text-ink"
            }`}
          >
            {t.emoji && <span>{t.emoji}</span>}
            {t.name}
            <span className={`text-[13px] ${c === t.id ? "text-white/60" : "text-mute"}`}>{t.n}</span>
          </Link>
        ))}
        {isAdmin && (
          <span className="shrink-0">
            <CategoryManager categories={categories} />
          </span>
        )}
      </div>

      {posts.length === 0 ? (
        <div className="rounded-[20px] bg-white p-12 text-center text-mute ring-1 ring-black/[.06]">Aún no hay publicaciones aquí. ¡Sé el primero en compartir algo!</div>
      ) : (
        posts.map((post) => <PostCard key={post.id} post={post} viewerId={user.id} commenters={commenters[post.id] ?? []} />)
      )}

      {(p > 1 || hasMore) && (
        <div className="flex justify-center gap-3 pt-2 text-[15px]">
          {p > 1 && (
            <Link href={href({ p: p - 1 })} className="rounded-full bg-white px-5 py-2.5 font-medium text-ink-2 ring-1 ring-black/[.08] hover:text-ink">
              ‹ Anteriores
            </Link>
          )}
          {hasMore && (
            <Link href={href({ p: p + 1 })} className="rounded-full bg-white px-5 py-2.5 font-medium text-ink-2 ring-1 ring-black/[.08] hover:text-ink">
              Más publicaciones ›
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
