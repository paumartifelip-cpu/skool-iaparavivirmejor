import Link from "next/link";
import PostCard from "@/components/community/PostCard";
import PostComposer from "@/components/community/PostComposer";
import { requireUser } from "@/lib/auth/auth";
import { lastCommenters, listCategories, listPosts } from "@/lib/community/social";

/**
 * Comunidad, en sencillo: un solo canal para escribir y leer. Una sola columna, sin destacados, historias ni barra lateral
 * (esos componentes siguen en src/components/community por si se quieren recuperar).
 */
export default async function CommunityPage({ searchParams }: PageProps<"/community">) {
  const user = await requireUser();
  const isAdmin = user.role === "admin";
  const sp = await searchParams;
  const p = Math.max(1, Number(sp.p) || 1);
  const [categories, { posts, hasMore }] = await Promise.all([listCategories(), listPosts(user.id, { page: p })]);
  const commenters = await lastCommenters(posts.map((x) => x.id));

  const href = (n: number) => (n > 1 ? `/community?p=${n}` : "/community");

  return (
    <div className="game-light mx-auto max-w-[760px] space-y-5">
      <h1 className="text-[30px] font-bold tracking-[-0.03em] sm:text-[34px]">Comunidad</h1>

      <PostComposer user={user} categories={categories} isAdmin={isAdmin} />

      {posts.length === 0 ? (
        <div className="rounded-[20px] bg-white p-12 text-center text-mute ring-1 ring-black/[.06]">Aún no hay publicaciones aquí. ¡Sé el primero en compartir algo!</div>
      ) : (
        posts.map((post) => <PostCard key={post.id} post={post} viewerId={user.id} commenters={commenters[post.id] ?? []} isAdmin={isAdmin} categories={categories} />)
      )}

      {(p > 1 || hasMore) && (
        <div className="flex justify-center gap-3 pt-2 text-[15px]">
          {p > 1 && (
            <Link href={href(p - 1)} className="rounded-full bg-white px-5 py-2.5 font-medium text-ink-2 ring-1 ring-black/[.08] hover:text-ink">
              ‹ Anteriores
            </Link>
          )}
          {hasMore && (
            <Link href={href(p + 1)} className="rounded-full bg-white px-5 py-2.5 font-medium text-ink-2 ring-1 ring-black/[.08] hover:text-ink">
              Más publicaciones ›
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
