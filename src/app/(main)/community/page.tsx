import Link from "next/link";
import CategoryManager from "@/components/community/CategoryManager";
import CommunitySidebar from "@/components/community/CommunitySidebar";
import MiniLeaderboard from "@/components/community/MiniLeaderboard";
import PostCard from "@/components/community/PostCard";
import PostComposer from "@/components/community/PostComposer";
import Quests from "@/components/Quests";
import { requireUser } from "@/lib/auth";
import { lastCommenters, listCategories, listPosts } from "@/lib/social";

const SORTS = [
  { key: "", label: "Actividad" },
  { key: "new", label: "Nuevas" },
  { key: "top", label: "Más gustadas" },
];

export default async function CommunityPage({ searchParams }: PageProps<"/community">) {
  const user = await requireUser();
  const isAdmin = user.role === "admin";
  const sp = await searchParams;
  const c = typeof sp.c === "string" ? sp.c : "";
  const s = typeof sp.s === "string" ? sp.s : "";
  const p = Math.max(1, Number(sp.p) || 1);
  const categories = listCategories();
  const { posts, hasMore } = listPosts(user.id, { categoryId: c || undefined, sort: s, page: p });
  const commenters = lastCommenters(posts.map((x) => x.id));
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
    <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
      <div className="min-w-0 space-y-5">
        <PostComposer user={user} categories={categories} isAdmin={isAdmin} defaultCategory={c || undefined} />

        <div className="flex flex-wrap items-center gap-2">
          <Chip href={href({ c: "", p: 1 })} active={!c}>
            Todo
          </Chip>
          {categories.map((cat) => (
            <Chip key={cat.id} href={href({ c: cat.id, p: 1 })} active={c === cat.id}>
              {cat.emoji} {cat.name}
            </Chip>
          ))}
          {isAdmin && <CategoryManager categories={categories} />}
          <div className="ml-auto flex gap-1 text-[14px]">
            {SORTS.map((o) => (
              <Link
                key={o.key}
                href={href({ s: o.key, p: 1 })}
                className={`rounded-md px-2.5 py-1.5 ${s === o.key ? "bg-white font-bold text-ink shadow-sm" : "text-mute hover:text-ink"}`}
              >
                {o.label}
              </Link>
            ))}
          </div>
        </div>

        {posts.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-line bg-white p-10 text-center text-mute">
            <div className="mb-2 text-4xl">💬</div>
            Aún no hay publicaciones aquí. ¡Sé el primero en escribir algo!
          </div>
        ) : (
          posts.map((post) => <PostCard key={post.id} post={post} viewerId={user.id} commenters={commenters[post.id] ?? []} />)
        )}

        {(p > 1 || hasMore) && (
          <div className="flex justify-center gap-3 pt-2 text-[15px]">
            {p > 1 && (
              <Link href={href({ p: p - 1 })} className="rounded-lg px-4 py-2 text-mute hover:bg-white">
                ‹ Anteriores
              </Link>
            )}
            {hasMore && (
              <Link href={href({ p: p + 1 })} className="rounded-lg px-4 py-2 text-mute hover:bg-white">
                Más publicaciones ›
              </Link>
            )}
          </div>
        )}
      </div>

      <div className="hidden space-y-5 lg:block">
        <CommunitySidebar isAdmin={isAdmin} />
        <Quests compact />
        <MiniLeaderboard />
      </div>
    </div>
  );
}

function Chip({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className={`rounded-full px-4 py-2 text-[15px] ${active ? "bg-[#202124] text-white" : "bg-[#ececf0] text-ink-2 hover:bg-[#e3e3e8]"}`}
    >
      {children}
    </Link>
  );
}
