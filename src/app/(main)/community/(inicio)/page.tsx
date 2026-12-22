import Link from "next/link";
import { VerMas } from "@/components/game/Movil";
import PostCard from "@/components/community/PostCard";
import PostComposer from "@/components/community/PostComposer";
import { requireUser } from "@/lib/auth/auth";
import { communityStats, lastCommenters, listCategories, listEvents, listPosts } from "@/lib/community/social";
import { cached } from "@/lib/core/memo";
import { cookies } from "next/headers";
import { nextEvent, validTimeZone } from "@/lib/community/next-class";
import MobileHead, { DeskHead } from "@/components/ui/MobileHead";

const TZ = "Europe/Madrid";

/** Móvil: la próxima clase en directo, dicha fácil («Mañana hay clase», «Lunes · 18:00»). Solo si es en las próximas 2 semanas. */
function classNotice(ev: { title: string; start: number; end: number } | null, now: number, tz: string | null) {
  // En la hora del alumno (la guarda su navegador); si aún no se sabe, la de España, y se dice
  const zone = tz ?? TZ;
  const dayKey = (t: number) => new Date(t).toLocaleDateString("en-CA", { timeZone: zone });
  if (!ev || ev.start - now > 14 * 864e5) return null;
  const live = now >= ev.start;
  const day = dayKey(ev.start);
  const title = live ? "La clase ya ha empezado" : day === dayKey(now) ? "Hoy hay clase" : day === dayKey(now + 864e5) ? "Mañana hay clase" : "Próxima clase";
  const wd = new Date(ev.start).toLocaleDateString("es-ES", { weekday: "long", timeZone: zone });
  const hour = new Date(ev.start).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit", timeZone: zone });
  return { title, when: live ? "En directo ahora" : `${wd.charAt(0).toUpperCase()}${wd.slice(1)} · ${hour}${tz ? "" : " (España)"}`, live };
}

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
  const [categories, { posts, hasMore }, stats, evs] = await Promise.all([
    listCategories(),
    listPosts(user.id, { page: p }),
    cached("community:stats", 300_000, communityStats, ["users"]),
    cached("home:events", 60_000, listEvents, ["events"]),
  ]);
  // eslint-disable-next-line react-hooks/purity -- la hora de ahora, en el servidor, para decir si la clase es hoy o mañana
  const now = Date.now();
  const notice = classNotice(nextEvent(evs, now), now, validTimeZone((await cookies()).get("tz")?.value));
  const commenters = await lastCommenters(posts.map((x) => x.id));

  const href = (n: number) => (n > 1 ? `/community?p=${n}` : "/community");

  const paged = p > 1 || hasMore;
  const card = (post: (typeof posts)[number]) => (
    <PostCard key={post.id} post={post} viewerId={user.id} commenters={commenters[post.id] ?? []} isAdmin={isAdmin} categories={categories} />
  );

  return (
    <div className="game-light mx-auto max-w-[760px] space-y-5 max-sm:space-y-3">
      <h1 className="pc-hide text-[30px] font-bold tracking-[-0.03em] max-sm:hidden sm:text-[34px]">Comunidad</h1>
      {/* Móvil (maqueta B de Pau): «128 compañeros, / Comunidad» y la próxima clase en un bloque morado */}
      <div className="pc-show-block px-1 sm:hidden">
        <MobileHead eyebrow={`${stats.members} ${stats.members === 1 ? "compañero" : "compañeros"},`} title="Comunidad" />
        <DeskHead eyebrow={`${stats.members} ${stats.members === 1 ? "compañero" : "compañeros"},`} title="Comunidad" />
        {/* La próxima clase: una fila fina (Pau: «más pequeño»), un cuadrito con el día, la frase y la flecha */}
        {notice && (
          <Link prefetch={false} href="/calendar" className="flex min-h-[60px] items-center gap-3 rounded-[20px] bg-white py-2 pl-2 pr-3 active:bg-white/70">
            <span aria-hidden className="grid h-11 w-11 shrink-0 place-items-center rounded-[14px] text-white" style={{ background: notice.live ? "#e5342b" : "#7b5cfa" }}>
              <svg viewBox="0 0 24 24" className="h-[22px] w-[22px]" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
                <rect x="3.5" y="5" width="17" height="15.5" rx="3" />
                <path d="M3.5 10h17M8 3v4M16 3v4" />
              </svg>
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate [font-size:16px] font-bold leading-tight text-[#14161f]">{notice.title}</span>
              <span className="mt-0.5 block truncate [font-size:14px] text-[#6b7080]">{notice.when}</span>
            </span>
            <span className="shrink-0 [font-size:15px] font-semibold" style={{ color: notice.live ? "#e5342b" : "#6b4be0" }}>
              {notice.live ? "Entrar" : "Ver"}
            </span>
          </Link>
        )}
      </div>

      <PostComposer user={user} categories={categories} isAdmin={isAdmin} />

      {posts.length === 0 ? (
        <div className="rounded-[20px] bg-white p-12 text-center text-mute ring-1 ring-black/[.06]">Aún no hay publicaciones aquí. ¡Sé el primero en compartir algo!</div>
      ) : (
        <>
          {posts.slice(0, FIRST).map(card)}
          {posts.length > FIRST && (
            <VerMas label="Ver más publicaciones">
              <div className={`space-y-5 max-sm:space-y-3 ${paged ? "sm:mb-5" : ""}`}>{posts.slice(FIRST).map(card)}</div>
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
      {/* Hueco para que el botón «Escribir» no tape la última publicación */}
      <div aria-hidden className="h-10 sm:hidden" />
    </div>
  );
}
