import Link from "next/link";
import { notFound } from "next/navigation";
import Avatar from "@/components/ui/Avatar";
import Comments from "@/components/community/Comments";
import CommunitySidebar from "@/components/community/CommunitySidebar";
import LikeButton from "@/components/community/LikeButton";
import PostActions from "@/components/community/PostActions";
import ShareButton from "@/components/community/ShareButton";
import { requireUser } from "@/lib/auth/auth";
import { levelFor } from "@/lib/rewards/levels";
import { getPost, listCategories, listComments, timeAgo } from "@/lib/community/social";

export default async function PostPage({ params }: PageProps<"/community/[postId]">) {
  const [{ postId }, user] = await Promise.all([params, requireUser()]);
  const isAdmin = user.role === "admin";
  // Todo a la vez: nada depende de lo demás
  const [post, rows, categories] = await Promise.all([getPost(user.id, postId), listComments(user.id, postId), listCategories()]);
  if (!post) notFound();
  const comments = rows.map(({ created_at, ...c }) => ({ ...c, when: timeAgo(created_at) }));

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
      <div className="min-w-0">
        <Link href="/community" className="mb-4 inline-block text-[15px] text-mute hover:text-ink max-sm:-mt-2 max-sm:mb-2 max-sm:inline-flex max-sm:min-h-12 max-sm:items-center max-sm:font-semibold max-sm:text-[#0060c7]">
          ‹ Volver a la comunidad
        </Link>
        <article className="rounded-2xl border border-line bg-white p-6 max-sm:p-4">
          <div className="flex items-center gap-3">
            <Avatar user={{ id: post.user_id, name: post.user_name, avatar: post.user_avatar }} size={44} level={levelFor(post.user_points)} />
            <div className="min-w-0 flex-1 text-[15px] leading-tight">
              <Link prefetch={false} href={`/members/${post.user_id}`} className="font-bold [overflow-wrap:anywhere] hover:underline">
                {post.user_name}
              </Link>
              <div className="text-[13px] text-mute">
                {timeAgo(post.created_at)}
                {post.updated_at && " · editado"}
                {post.category_name && (
                  <>
                    {" · "}
                    <Link href={`/community?c=${post.category_id}`} className="hover:underline">
                      {post.category_name}
                    </Link>
                  </>
                )}
              </div>
            </div>
            {post.pinned ? <span className="rounded-full bg-accent/10 px-2.5 py-1 text-xs font-semibold text-accent">Fijado</span> : null}
            <PostActions
              post={{ id: post.id, title: post.title, body: post.body, category_id: post.category_id }}
              pinned={!!post.pinned}
              canEdit={post.user_id === user.id || isAdmin}
              isAdmin={isAdmin}
              categories={categories}
            />
          </div>
          {post.title && <h1 className="[overflow-wrap:anywhere] mt-4 text-2xl font-bold leading-tight max-sm:text-[21px] max-sm:font-semibold">{post.title}</h1>}
          {post.body && <div className="prose-lesson mt-3" dangerouslySetInnerHTML={{ __html: post.body }} />}
          <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line pt-3">
            <LikeButton kind="post" id={post.id} count={post.likes} liked={!!post.liked} own={post.user_id === user.id} />
            <span className="text-[15px] text-mute max-sm:hidden">
              {post.comments} {post.comments === 1 ? "comentario" : "comentarios"}
            </span>
            <ShareButton path={`/community/${post.id}`} title={post.title || `Publicación de ${post.user_name}`} postId={post.id} />
          </div>
          <div className="mt-5 border-t border-line pt-5">
            <Comments postId={post.id} comments={comments} me={{ id: user.id, name: user.name, avatar: user.avatar, isAdmin }} />
          </div>
        </article>
      </div>
      <div className="hidden lg:block">
        <CommunitySidebar isAdmin={isAdmin} />
      </div>
    </div>
  );
}
