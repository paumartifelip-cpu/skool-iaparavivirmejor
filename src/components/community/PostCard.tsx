import Link from "next/link";
import Avatar from "@/components/ui/Avatar";
import UserName from "@/components/rewards/club/UserName";
import { levelFor } from "@/lib/rewards/levels";
import type { PostRow } from "@/lib/community/social";
import { timeAgo } from "@/lib/community/social";
import { excerpt, firstThumb } from "@/lib/core/text";
import LikeButton from "./LikeButton";
import PostActions from "./PostActions";
import type { Category } from "@/lib/community/social";
import ShareButton from "./ShareButton";

const BG = [
  "linear-gradient(150deg,#0a84ff,#5e2bff)",
  "linear-gradient(150deg,#ff2d95,#ff9f0a)",
  "linear-gradient(150deg,#30d158,#0a84ff)",
  "linear-gradient(150deg,#bf5af2,#ff375f)",
  "linear-gradient(150deg,#ff9f0a,#ff375f)",
  "linear-gradient(150deg,#64d2ff,#5e5ce6)",
];
export const bgFor = (s: string) => BG[[...s].reduce((n, c) => n + c.charCodeAt(0), 0) % BG.length];

/** Una publicación como en Instagram: quién, la imagen grande (o una tarjeta de color con el título) y las acciones. */
export default function PostCard({
  post,
  viewerId,
  commenters,
  isAdmin = false,
  categories = [],
}: {
  post: PostRow;
  viewerId: string;
  commenters: { name: string; avatar: string | null }[];
  isAdmin?: boolean;
  categories?: Category[];
}) {
  const mine = post.user_id === viewerId;
  const thumb = firstThumb(post.body);
  const text = excerpt(post.body, 240);
  const link = `/community/${post.id}`;
  return (
    <article className="overflow-hidden rounded-[28px] bg-white/90 shadow-[0_1px_2px_rgba(0,0,0,.04),0_14px_40px_rgba(0,0,0,.07)] ring-1 ring-black/[.04] backdrop-blur-xl">
      {/* Quién */}
      <header className="flex items-center gap-3 px-4 py-3.5">
        <Avatar user={{ id: post.user_id, name: post.user_name, avatar: post.user_avatar, frame: post.user_frame }} size={40} level={levelFor(post.user_points)} />
        <div className="min-w-0 text-[15px] leading-tight">
          <div className="flex items-center gap-1.5">
            <Link href={`/members/${post.user_id}`} className="truncate font-semibold hover:underline">
              <UserName name={post.user_name} color={post.user_color} badge={post.user_badge} />
            </Link>
          </div>
          <div className="mt-0.5 truncate text-[13px] text-mute">
            {timeAgo(post.created_at)}
          </div>
        </div>
        <div className="ml-auto flex shrink-0 items-center gap-1">
          {post.pinned ? <span className="rounded-full bg-[#0071e3] px-3 py-1 text-[12px] font-semibold text-white">📌 Fijado</span> : null}
          {/* Editar / Borrar: tus publicaciones (y el admin, todas) */}
          {(mine || isAdmin) && (
            <PostActions
              post={{ id: post.id, title: post.title, body: post.body, category_id: post.category_id }}
              pinned={!!post.pinned}
              canEdit={mine || isAdmin}
              isAdmin={isAdmin}
              categories={categories}
            />
          )}
        </div>
      </header>

      {/* La imagen, o el título en grande sobre color */}
      <Link href={link} className="group block overflow-hidden" aria-label={post.title}>
        {thumb ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img loading="lazy" decoding="async" src={thumb} alt="" className="max-h-[520px] w-full object-cover transition duration-500 group-hover:scale-[1.02]" />
        ) : (
          <div className="relative grid min-h-[220px] place-items-center px-8 py-10 text-center text-white" style={{ background: bgFor(post.id) }}>
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_80%_10%,rgba(255,255,255,.3),transparent_45%)]" />
            <h2 className="relative text-[28px] font-bold leading-[1.1] tracking-[-0.02em] transition duration-500 group-hover:scale-[1.03] sm:text-[32px]">{post.title}</h2>
          </div>
        )}
      </Link>

      {/* Acciones */}
      <div className="flex items-center gap-1 px-3 pt-2.5">
        <LikeButton kind="post" id={post.id} count={post.likes} liked={!!post.liked} own={post.user_id === viewerId} />
        <Link href={`${link}#comentarios`} className="flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[15px] text-mute hover:bg-black/[.05] hover:text-ink" aria-label="Comentar">
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8">
            <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.4A8 8 0 1 1 21 12Z" strokeLinejoin="round" />
          </svg>
          Comentar
          {post.comments > 0 && <span className="tabular-nums opacity-70">· {post.comments}</span>}
        </Link>
        <ShareButton path={link} title={post.title} postId={post.id} />
      </div>

      {/* Texto */}
      <Link href={link} className="block px-5 pb-5 pt-1.5">
        {thumb && <h2 className="text-[19px] font-bold leading-snug tracking-[-0.01em]">{post.title}</h2>}
        {text && <p className="mt-1 line-clamp-3 text-[15px] leading-relaxed text-ink-2">{text}</p>}
        {post.comments > 0 && (
          <span className="mt-2.5 flex items-center gap-2 text-[14px] text-mute">
            {commenters.length > 0 && (
              <span className="flex -space-x-2">
                {commenters.map((c, i) => (
                  <span key={i} className="rounded-full ring-2 ring-white">
                    <Avatar user={c} size={22} link={false} />
                  </span>
                ))}
              </span>
            )}
            Ver {post.comments === 1 ? "el comentario" : `los ${post.comments} comentarios`}
            {post.last_comment_at && <span className="hidden sm:inline">· último {timeAgo(post.last_comment_at)}</span>}
          </span>
        )}
      </Link>
    </article>
  );
}
