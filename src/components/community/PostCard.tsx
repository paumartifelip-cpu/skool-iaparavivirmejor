import Link from "next/link";
import Avatar from "@/components/Avatar";
import UserName, { MediaChip } from "@/components/club/UserName";
import type { Tier } from "@/lib/card-designs";
import { levelFor } from "@/lib/levels";
import type { PostRow } from "@/lib/social";
import { timeAgo } from "@/lib/social";
import { excerpt, firstThumb } from "@/lib/text";
import LikeButton from "./LikeButton";

export default function PostCard({
  post,
  viewerId,
  commenters,
  media,
}: {
  post: PostRow;
  viewerId: string;
  commenters: { name: string; avatar: string | null }[];
  media?: { media: number; tier: Tier };
}) {
  const thumb = firstThumb(post.body);
  const text = excerpt(post.body, 220);
  return (
    <article className="group relative rounded-[26px] bg-white/85 p-5 shadow-[0_1px_2px_rgba(0,0,0,.04),0_10px_30px_rgba(0,0,0,.05)] ring-1 ring-black/[.04] backdrop-blur-xl transition duration-300 hover:-translate-y-0.5 hover:shadow-[0_2px_4px_rgba(0,0,0,.04),0_22px_50px_rgba(0,0,0,.1)] sm:p-6">
      <Link href={`/community/${post.id}`} className="absolute inset-0 rounded-[26px]" aria-label={post.title} />
      <div className="flex gap-5">
        <div className="min-w-0 flex-1">
          <div className="relative z-10 flex items-center gap-3">
            <Avatar user={{ id: post.user_id, name: post.user_name, avatar: post.user_avatar, frame: post.user_frame }} size={44} level={levelFor(post.user_points)} />
            <div className="min-w-0 text-[15px] leading-tight">
              <div className="flex items-center gap-1.5">
                <Link href={`/members/${post.user_id}`} className="truncate font-semibold hover:underline">
                  <UserName name={post.user_name} color={post.user_color} badge={post.user_badge} />
                </Link>
                {media && <MediaChip media={media.media} tier={media.tier} />}
              </div>
              <div className="mt-0.5 text-[13px] text-mute">{timeAgo(post.created_at)}</div>
            </div>
            <div className="ml-auto flex shrink-0 items-center gap-2">
              {post.category_name && (
                <Link
                  href={`/community?c=${post.category_id}`}
                  className="hidden rounded-full bg-black/[.05] px-3 py-1 text-[13px] font-medium text-ink-2 hover:bg-black/[.08] sm:inline-block"
                >
                  {post.category_emoji} {post.category_name}
                </Link>
              )}
              {post.pinned ? <span className="rounded-full bg-[#0071e3] px-3 py-1 text-[12px] font-semibold text-white">📌 Fijado</span> : null}
            </div>
          </div>
          <h2 className="mt-4 text-[21px] font-bold leading-snug tracking-[-0.015em]">{post.title}</h2>
          {text && <p className="mt-1.5 line-clamp-2 text-[15px] leading-relaxed text-ink-2">{text}</p>}
        </div>
        {thumb && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={thumb} alt="" className="mt-14 hidden h-[110px] w-[160px] shrink-0 rounded-2xl object-cover shadow-[0_8px_20px_rgba(0,0,0,.12)] transition duration-300 group-hover:scale-[1.03] sm:block" />
        )}
      </div>
      <div className="relative z-10 mt-4 flex w-fit items-center gap-3">
        <LikeButton kind="post" id={post.id} count={post.likes} liked={!!post.liked} own={post.user_id === viewerId} />
        <Link href={`/community/${post.id}#comentarios`} className="flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[15px] text-mute hover:bg-black/[.05]">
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
            {post.last_comment_at && <span className="ml-2 hidden text-[13px] text-[#0071e3] sm:inline">Último comentario {timeAgo(post.last_comment_at)}</span>}
          </div>
        )}
      </div>
    </article>
  );
}
