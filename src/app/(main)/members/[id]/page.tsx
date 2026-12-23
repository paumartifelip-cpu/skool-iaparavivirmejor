import Link from "next/link";
import { postName } from "@/lib/core/text";
import MobileHead, { DeskHead } from "@/components/ui/MobileHead";
import { Bolita, CARD_LIST, Chevron, ICONS, ROW, Textos, ic } from "@/app/(main)/perfil/Piezas";
import { notFound } from "next/navigation";
import Avatar from "@/components/ui/Avatar";
import Cromo from "@/components/rewards/Cromo";
import { requireUser } from "@/lib/auth/auth";
import { getAlbum } from "@/lib/rewards/cards";
import { db } from "@/lib/core/db";
import { levelFor, levelName as rankLabel } from "@/lib/rewards/levels";
import { formatDate } from "@/lib/core/site";
import { getMember, isOnline, memberPhone, timeAgo } from "@/lib/community/social";
import { ACHIEVEMENTS, earnedAchievements, streakOf } from "@/lib/rewards/achievements";
import { whatsappLink } from "@/lib/community/whatsapp";
import { EmojiIcon } from "@/components/ui/EmojiText";
import Bola from "@/components/ui/Bola";

export default async function MemberPage({ params }: PageProps<"/members/[id]">) {
  const { id } = await params;
  const [me, m] = await Promise.all([requireUser(), getMember(id)]);
  if (!m) notFound();
  const level = levelFor(m.points);
  const levelName = rankLabel(level);
  // Todo a la vez (antes, seis preguntas a la base de datos una detrás de otra)
  const [album, phone, posts, counts, earnedRows, streakInfo] = await Promise.all([
    getAlbum(m.id),
    memberPhone(m.id),
    db.prepare("SELECT id, title, LEFT(body, 1500) AS body, created_at FROM posts WHERE user_id = ? ORDER BY created_at DESC LIMIT 5").all(m.id) as Promise<{ id: string; title: string; body: string; created_at: string }[]>,
    db
      .prepare("SELECT (SELECT COUNT(*) FROM posts WHERE user_id = ?) AS posts, (SELECT COUNT(*) FROM comments WHERE user_id = ?) AS comments")
      .get(m.id, m.id) as Promise<{ posts: number; comments: number }>,
    earnedAchievements(m.id),
    streakOf(m.id),
  ]);
  const unlocked = album.filter((c) => c.unlocked_id);
  const online = isOnline(m.last_seen_at);
  const earned = new Set(earnedRows.map((e) => e.code));
  const badges = ACHIEVEMENTS.filter((a) => earned.has(a.code));
  const streak = streakInfo.current;

  const first = m.name.split(" ")[0];
  const H2 = "mb-2 flex items-end justify-between gap-3 px-5 max-sm:px-4";
  const MORE = "inline-flex min-h-11 items-center text-[16px] font-semibold text-[#c2410c] hover:underline";
  const CARD = "rounded-[28px] bg-white p-6 max-sm:rounded-[24px] max-sm:p-5";

  return (
    <div className="mx-auto max-w-[1040px]">
      <MobileHead eyebrow="Miembro" title={m.name} />
      <DeskHead eyebrow="Miembro" title={m.name} />
      <div className="grid items-start gap-6 max-sm:gap-4 lg:grid-cols-[360px_minmax(0,1fr)]">
        <div className="min-w-0 space-y-4">
          <section className={`${CARD} flex flex-col items-center text-center`}>
            <Avatar user={m} size={120} online={online} link={false} />
            <p className="[overflow-wrap:anywhere] mt-4 max-w-full text-[24px] font-extrabold leading-tight tracking-[-0.02em] text-[#14161f] max-sm:hidden">{m.name}</p>
            <p className="mt-0.5 text-[17px] text-[#6b7080] max-sm:mt-3">{levelName}</p>
            {m.bio && <p className="[overflow-wrap:anywhere] mt-3 max-w-full whitespace-pre-wrap text-[17px] leading-snug text-ink-2">{m.bio}</p>}
            {phone && m.id !== me.id && (
              <a
                href={whatsappLink(`¡Hola, ${first}! Soy ${me.name.split(" ")[0]}, de IA para Vivir Mejor.`, phone)}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-5 inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full bg-[#ff6a1a] px-6 text-[17px] font-semibold text-white hover:bg-[#f25c0c]"
              >
                Escribirle por WhatsApp
              </a>
            )}
            {m.id === me.id && (
              <Link href="/perfil" className="mt-5 inline-flex min-h-[52px] w-full items-center justify-center rounded-full bg-[#f2f2f6] px-6 text-[17px] font-semibold text-ink hover:bg-[#e8e8ee]">
                Editar mi perfil
              </Link>
            )}
            {phone && m.id === me.id && <p className="mt-3 text-[15px] leading-snug text-[#8e8e93]">Tus compañeros ven aquí el botón para escribirte por WhatsApp.</p>}
          </section>

          <div className="grid grid-cols-3 gap-3">
            <Stat n={m.points} label="Paúntos" />
            <Stat n={counts.posts} label="Publicaciones" />
            <Stat n={unlocked.length} label="Cromos" />
          </div>

          <div className={CARD_LIST}>
            <div className={ROW}>
              <Bolita>{ic(<><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></>)}</Bolita>
              <Textos title={online ? "En línea ahora" : "Última vez"} sub={online ? "Está dentro de la escuela" : m.last_seen_at ? `Activo ${timeAgo(m.last_seen_at)}` : "Todavía no ha entrado"} />
            </div>
            {m.location && (
              <div className={ROW}>
                <Bolita>{ic(<><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0C18.5 15.4 12 21 12 21Z" /><circle cx="12" cy="10" r="2.4" /></>)}</Bolita>
                <Textos title="Vive en" sub={m.location} />
              </div>
            )}
            {streak > 0 && (
              <div className={ROW}>
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#f2f2f6]"><Bola name="o-racha" size={26} /></span>
                <Textos title="Racha" sub={`${streak} ${streak === 1 ? "día seguido" : "días seguidos"}`} />
              </div>
            )}
            <div className={ROW}>
              <Bolita>{ICONS.fecha}</Bolita>
              <Textos title="En la escuela desde" sub={formatDate(m.created_at)} />
            </div>
          </div>
        </div>

        <div className="min-w-0 space-y-6 max-sm:space-y-5">
          <section>
            <div className={H2}>
              <h2 className="text-[20px] font-bold tracking-[-0.01em] text-ink">
                Logros <span className="font-medium text-[#8e8e93]">{badges.length} de {ACHIEVEMENTS.length}</span>
              </h2>
              {m.id === me.id && <Link href="/juego/objetivos/logros" className={MORE}>Ver todos</Link>}
            </div>
            <div className={CARD}>
              {badges.length === 0 ? (
                <p className="text-[17px] text-[#6b7080]">Aún no tiene logros.</p>
              ) : (
                <div className="flex flex-wrap gap-3">
                  {badges.map((a) => (
                    <span key={a.code} title={`${a.name}: ${a.desc}`} className="grid h-14 w-14 place-items-center rounded-full bg-[#f2f2f6]">
                      <EmojiIcon emoji={a.emoji} size={36} fallback="logros" />
                    </span>
                  ))}
                </div>
              )}
            </div>
          </section>

          <section>
            <div className={H2}>
              <h2 className="text-[20px] font-bold tracking-[-0.01em] text-ink">
                Álbum de cromos <span className="font-medium text-[#8e8e93]">{unlocked.length} de {album.length}</span>
              </h2>
              <Link href={m.id === me.id ? "/album" : `/album/${m.id}`} className={MORE}>Ver álbum</Link>
            </div>
            <div className={CARD}>
              {unlocked.length === 0 ? (
                <p className="text-[17px] leading-snug text-[#6b7080]">Todavía no ha conseguido ningún cromo. Se consiguen al terminar cursos.</p>
              ) : (
                <div className="grid grid-cols-3 gap-4 sm:grid-cols-4 lg:grid-cols-5">
                  {unlocked
                    .slice(-10)
                    .reverse()
                    .map((c) => (
                      <Cromo key={c.id} card={{ ...c, level: c.level ?? undefined }} size="sm" interactive={false} />
                    ))}
                </div>
              )}
            </div>
          </section>

          <section>
            <div className={H2}>
              <h2 className="text-[20px] font-bold tracking-[-0.01em] text-ink">Lo último que ha publicado</h2>
            </div>
            {posts.length === 0 ? (
              <p className={`${CARD} text-[17px] leading-snug text-[#6b7080]`}>
                Aún no ha publicado nada{counts.comments ? `, pero lleva ${counts.comments} comentarios` : ""}.
              </p>
            ) : (
              <div className={CARD_LIST}>
                {posts.map((p) => (
                  <Link key={p.id} prefetch={false} href={`/community/${p.id}`} className={`${ROW} hover:bg-black/[.02]`}>
                    <Textos title={<span className="line-clamp-2">{postName(p)}</span>} sub={timeAgo(p.created_at)} />
                    <Chevron />
                  </Link>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

function Stat({ n, label }: { n: number; label: string }) {
  return (
    <div className="rounded-[22px] bg-white px-2 py-4 text-center">
      <div className="text-[24px] font-extrabold leading-none tracking-[-0.02em] text-[#14161f]">{n}</div>
      <div className="mt-1.5 text-[14px] text-[#6b7080]">{label}</div>
    </div>
  );
}
