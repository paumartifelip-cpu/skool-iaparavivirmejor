import Link from "next/link";
import { VerMas } from "@/components/game/Movil";
import PostCard from "@/components/community/PostCard";
import PostComposer from "@/components/community/PostComposer";
import { requireUser } from "@/lib/auth/auth";
import { lastCommenters, listCategories, listPosts } from "@/lib/community/social";

/** Móvil: las primeras publicaciones y, el resto, detrás de un botón. */
const FIRST = 4;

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

  const paged = p > 1 || hasMore;
  const card = (post: (typeof posts)[number]) => (
    <PostCard key={post.id} post={post} viewerId={user.id} commenters={commenters[post.id] ?? []} isAdmin={isAdmin} categories={categories} />
  );

  return (
    <div className="game-light mx-auto max-w-[760px] space-y-5 max-sm:space-y-2.5">
      {/* En el móvil ya lo dice la cabecera */}
      <h1 className="text-[30px] font-bold tracking-[-0.03em] max-sm:sr-only sm:text-[34px]">Comunidad</h1>

      <PostComposer user={user} categories={categories} isAdmin={isAdmin} />

      {posts.length === 0 ? (
        <div className="rounded-[20px] bg-white p-12 text-center text-mute ring-1 ring-black/[.06]">Aún no hay publicaciones aquí. ¡Sé el primero en compartir algo!</div>
      ) : (
        <>
          {posts.slice(0, FIRST).map(card)}
          {posts.length > FIRST && (
            <VerMas label="Ver más publicaciones">
              <div className={`space-y-5 max-sm:space-y-2.5 ${paged ? "sm:mb-5" : ""}`}>{posts.slice(FIRST).map(card)}</div>
            </VerMas>
          )}
        </>
      )}

      {paged && (
        <div className="flex justify-center gap-3 pt-2 text-[15px]">
          {p > 1 && (
            <Link href={href(p - 1)} className="rounded-full bg-white px-5 py-2.5 max-sm:flex max-sm:min-h-[50px] max-sm:flex-1 max-sm:items-center max-sm:justify-center font-medium text-ink-2 ring-1 ring-black/[.08] hover:text-ink">
              ‹ Anteriores
            </Link>
          )}
          {hasMore && (
            <Link href={href(p + 1)} className="rounded-full bg-white px-5 py-2.5 max-sm:flex max-sm:min-h-[50px] max-sm:flex-1 max-sm:items-center max-sm:justify-center font-medium text-ink-2 ring-1 ring-black/[.08] hover:text-ink">
              Más publicaciones ›
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
