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
/** Un emoji al principio del título: en el ordenador se queda; en el móvil, fuera (menos ruido). */
const LEAD = /^(\p{Extended_Pictographic}(\uFE0F|\u200D\p{Extended_Pictographic})*\s*)+/u;
function TitleText({ title }: { title: string }) {
  const lead = title.match(LEAD)?.[0] ?? "";
  if (!lead) return <>{title}</>;
  return (
    <>
      <span className="max-sm:hidden">{lead}</span>
      {title.slice(lead.length)}
    </>
  );
}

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
    // En el móvil, tarjeta blanca con mucho aire y esquinas de 28 px (maqueta B de Pau), sin sombra ni borde
    <article className="overflow-hidden rounded-[24px] bg-white max-sm:mx-1 max-sm:rounded-[28px] max-sm:pb-1 max-sm:!shadow-none max-sm:ring-0 shadow-[0_1px_2px_rgba(0,0,0,.05),0_8px_28px_rgba(0,0,0,.06)] ring-1 ring-black/[.06] transition hover:shadow-[0_1px_2px_rgba(0,0,0,.05),0_14px_40px_rgba(0,0,0,.09)]">
      {/* Quién */}
      <header className="flex items-center gap-3 px-5 pt-4 max-sm:px-[18px]">
        <Avatar user={{ id: post.user_id, name: post.user_name, avatar: post.user_avatar, frame: post.user_frame }} size={40} level={levelFor(post.user_points)} />
        <div className="min-w-0 text-[15px] leading-tight">
          <div className="flex items-center gap-1.5">
            <Link prefetch={false} href={`/members/${post.user_id}`} className="truncate font-semibold hover:underline">
              <UserName name={post.user_name} color={post.user_color} badge={post.user_badge} />
            </Link>
          </div>
          <div className="mt-0.5 truncate text-[13px] text-mute">
            {timeAgo(post.created_at)}
          </div>
        </div>
        <div className="ml-auto flex shrink-0 items-center gap-1">
          {post.pinned ? (
            <span className="rounded-full bg-[#0071e3] px-3 py-1 text-[12px] font-semibold text-white max-sm:rounded-none max-sm:bg-transparent max-sm:px-0 max-sm:text-[14px] max-sm:font-medium max-sm:text-[#6b7080]">
              Fijado
            </span>
          ) : null}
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

      {/* Lo que ha escrito: título (si tiene) y texto, sobre blanco */}
      {(post.title || text) && (
        <Link prefetch={false} href={link} className="block px-5 pt-3 max-sm:px-[18px]">
          {post.title && <h2 className="[overflow-wrap:anywhere] text-[20px] font-bold leading-snug tracking-[-0.015em] text-ink max-sm:line-clamp-2 max-sm:[font-size:19px] max-sm:font-extrabold max-sm:text-[#14161f]"><TitleText title={post.title} /></h2>}
          {text && <p className={`[overflow-wrap:anywhere] line-clamp-4 max-sm:line-clamp-2 text-[16px] leading-relaxed text-ink-2 max-sm:[font-size:17px] max-sm:leading-[1.4] max-sm:text-[#33384a] ${post.title ? "mt-1" : ""}`}>{text}</p>}
        </Link>
      )}

      {/* La foto o el vídeo, si hay */}
      {/* En el móvil, la foto solo si no hay nada escrito (tarjetas limpias: quién, título y 2 líneas) */}
      {thumb && (
        <Link prefetch={false} href={link} className={`group ${post.title || text ? "max-sm:hidden" : ""} mx-5 max-sm:mx-[18px] mt-3 block overflow-hidden rounded-[16px] bg-black/[.03] ring-1 ring-black/[.05]`} aria-label={post.title || "Ver la publicación"}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img loading="lazy" decoding="async" src={thumb} alt="" className="max-h-[460px] w-full object-cover transition duration-500 group-hover:scale-[1.015]" />
        </Link>
      )}

      {/* Móvil: las acciones en una sola fila de texto gris, «Me gusta · 14 · Responder» */}
      <div className="flex items-center gap-2.5 px-[18px] sm:hidden">
        <LikeButton kind="post" id={post.id} count={post.likes} liked={!!post.liked} own={mine} plain />
        <span aria-hidden className="text-[#b9bcc6]">·</span>
        <Link prefetch={false} href={`${link}#comentar`} className="flex min-h-12 items-center whitespace-nowrap [font-size:15px] font-medium text-[#6b7080]">
          Responder
          {post.comments > 0 && <span className="tabular-nums">&nbsp;·&nbsp;{post.comments}</span>}
        </Link>
      </div>

      {/* Acciones */}
      <div className="mt-3 flex items-center justify-between gap-0 border-t border-black/[.06] px-2 py-2 max-sm:hidden sm:justify-start sm:gap-1 sm:px-3">
        <LikeButton kind="post" id={post.id} count={post.likes} liked={!!post.liked} own={mine} />
        <Link prefetch={false} href={`${link}#comentar`} className="flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-1 max-sm:min-h-12 max-sm:px-3 text-[14px] text-mute hover:bg-black/[.05] hover:text-ink sm:px-2.5 sm:text-[15px]" aria-label="Comentar">
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8">
            <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.4A8 8 0 1 1 21 12Z" strokeLinejoin="round" />
          </svg>
          <span className="max-sm:sr-only">Comentar</span>
          {post.comments > 0 && <span className="tabular-nums opacity-70 max-sm:opacity-100"><span className="max-sm:hidden">· </span>{post.comments}</span>}
        </Link>
        <ShareButton path={link} title={post.title || `Publicación de ${post.user_name}`} postId={post.id} />
      </div>

      {post.comments > 0 && (
        <Link prefetch={false} href={`${link}#comentarios`} className="flex items-center gap-2 border-t border-black/[.06] px-5 py-3 max-sm:hidden text-[14px] text-mute hover:text-ink">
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
        </Link>
      )}
    </article>
  );
}
