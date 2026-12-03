import Link from "next/link";
import Avatar from "@/components/Avatar";
import { levelFor } from "@/lib/levels";
import type { PostRow } from "@/lib/social";
import { timeAgo } from "@/lib/social";
import { excerpt, firstThumb } from "@/lib/text";
import LikeButton from "./LikeButton";

export default function PostCard({
  post,
  viewerId,
  commenters,
}: {
  post: PostRow;
  viewerId: string;
  commenters: { name: string; avatar: string | null }[];
}) {
  const thumb = firstThumb(post.body);
  const text = excerpt(post.body, 200);
  return (
    <article className="relative rounded-2xl border border-line bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,.04)] transition hover:shadow-[0_2px_10px_rgba(0,0,0,.08)]">
      <Link href={`/community/${post.id}`} className="absolute inset-0 rounded-2xl" aria-label={post.title} />
      <div className="flex gap-4">
        <div className="min-w-0 flex-1">
          <div className="relative z-10 flex items-center gap-3">
            <Avatar user={{ id: post.user_id, name: post.user_name, avatar: post.user_avatar }} level={levelFor(post.user_points)} />
            <div className="min-w-0 text-[15px] leading-tight">
              <Link href={`/members/${post.user_id}`} className="font-bold hover:underline">
                {post.user_name}
              </Link>
              <div className="text-[13px] text-mute">
                {timeAgo(post.created_at)}
                {post.category_name && (
                  <>
                    {" · "}
                    <Link href={`/community?c=${post.category_id}`} className="hover:underline">
                      {post.category_emoji} {post.category_name}
                    </Link>
                  </>
                )}
              </div>
            </div>
            {post.pinned ? (
              <span className="ml-auto rounded-full bg-accent/10 px-2.5 py-1 text-xs font-semibold text-accent">📌 Fijado</span>
            ) : null}
          </div>
          <h2 className="mt-3 text-[19px] font-bold leading-snug">{post.title}</h2>
          {text && <p className="mt-1 line-clamp-2 text-[15px] leading-snug text-ink-2">{text}</p>}
        </div>
        {thumb && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={thumb} alt="" className="mt-12 h-[90px] w-[130px] shrink-0 rounded-lg object-cover" />
        )}
      </div>
      <div className="relative z-10 mt-3 flex w-fit items-center gap-4">
        <LikeButton kind="post" id={post.id} count={post.likes} liked={!!post.liked} own={post.user_id === viewerId} />
        <Link href={`/community/${post.id}#comentarios`} className="flex items-center gap-1.5 rounded-md px-1.5 py-1 text-[15px] text-mute hover:bg-page">
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8">
            <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.4A8 8 0 1 1 21 12Z" strokeLinejoin="round" />
          </svg>
          {post.comments > 0 && post.comments}
        </Link>
        {commenters.length > 0 && (
          <div className="flex items-center">
            <div className="flex -space-x-2">
              {commenters.map((c, i) => (
                <span key={i} className="rounded-full ring-2 ring-white">
                  <Avatar user={c} size={24} link={false} />
                </span>
              ))}
            </div>
            {post.last_comment_at && <span className="ml-2 text-[13px] text-[#0071e3]">Último comentario {timeAgo(post.last_comment_at)}</span>}
          </div>
        )}
      </div>
    </article>
  );
}
