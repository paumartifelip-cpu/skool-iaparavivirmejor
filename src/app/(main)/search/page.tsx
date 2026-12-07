import { Suspense } from "react";
import SearchBox from "@/components/layout/SearchBox";
import Link from "next/link";
import Avatar from "@/components/ui/Avatar";
import { requireUser } from "@/lib/auth/auth";
import { levelFor } from "@/lib/rewards/levels";
import { search, timeAgo } from "@/lib/community/social";
import { excerpt } from "@/lib/core/text";
import PageTitle from "@/components/layout/PageTitle";

export default async function SearchPage({ searchParams }: PageProps<"/search">) {
  const user = await requireUser();
  const raw = (await searchParams).q;
  const q = (typeof raw === "string" ? raw : "").trim().slice(0, 100);
  const r = q.length >= 2 ? await search(q, user.role === "admin") : null;
  const total = r ? r.posts.length + r.courses.length + r.lessons.length + r.members.length : 0;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex md:hidden">
        <Suspense fallback={<div className="h-10 flex-1 rounded-full bg-black/[.05]" />}>
          <SearchBox />
        </Suspense>
      </div>
      <PageTitle
        eyebrow="Buscar"
        title={
          q ? (
            <>
              Resultados para «{q}» <span className="font-normal text-mute">({total})</span>
            </>
          ) : (
            "¿Qué buscas?"
          )
        }
      />
      {/^(42|(cu[aá]l es )?el sentido de la vida\??|sentido de la vida)$/i.test(q) && (
        <div className="overflow-hidden rounded-3xl bg-gradient-to-br from-[#0b1026] via-[#1b1f4b] to-[#3a1c5c] p-8 text-center text-white shadow-[0_20px_60px_rgba(27,31,75,.35)]">
          <div className="text-6xl font-black tracking-tight">42</div>
          <p className="mt-3 text-[17px] text-white/85">La respuesta al sentido de la vida, el universo y todo lo demás.</p>
          <p className="mt-1 text-[14px] text-white/60">La pregunta exacta… esa la vas descubriendo en cada clase. 🐬 No te olvides la toalla.</p>
        </div>
      )}
      {!r && <p className="text-mute">Escribe al menos 2 letras en el buscador de arriba.</p>}
      {r && total === 0 && !/^42$/.test(q) && <p className="text-mute">No hay nada con «{q}». Prueba con otra palabra.</p>}

      {r && r.courses.length > 0 && (
        <Section title="Cursos">
          <div className="grid gap-3 sm:grid-cols-2">
            {r.courses.map((c) => (
              <Link key={c.id} href={`/classroom/${c.id}`} className="flex gap-3 rounded-2xl border border-line bg-white p-3 hover:shadow-sm">
                {c.cover && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={c.cover} alt="" className="h-16 w-24 shrink-0 rounded-md object-cover" />
                )}
                <div className="min-w-0">
                  <div className="truncate font-bold">{c.title}</div>
                  <div className="line-clamp-2 text-[13px] text-mute">{c.description}</div>
                </div>
              </Link>
            ))}
          </div>
        </Section>
      )}

      {r && r.lessons.length > 0 && (
        <Section title="Lecciones">
          <ul className="divide-y divide-line rounded-2xl border border-line bg-white">
            {r.lessons.map((l) => (
              <li key={l.id}>
                <Link href={`/classroom/${l.course_id}?md=${l.id}`} className="block px-4 py-3 hover:bg-page">
                  <div className="font-medium">{l.title}</div>
                  <div className="text-[13px] text-mute">{l.course_title}</div>
                </Link>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {r && r.posts.length > 0 && (
        <Section title="Publicaciones">
          <ul className="divide-y divide-line rounded-2xl border border-line bg-white">
            {r.posts.map((p) => (
              <li key={p.id}>
                <Link href={`/community/${p.id}`} className="block px-4 py-3 hover:bg-page">
                  <div className="font-medium">{p.title}</div>
                  <div className="line-clamp-1 text-[13px] text-mute">
                    {p.user_name} · {timeAgo(p.created_at)} · {excerpt(p.body, 120)}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {r && r.members.length > 0 && (
        <Section title="Miembros">
          <div className="grid gap-3 sm:grid-cols-2">
            {r.members.map((m) => (
              <Link key={m.id} href={`/members/${m.id}`} className="flex items-center gap-3 rounded-2xl border border-line bg-white p-3 hover:shadow-sm">
                <Avatar user={m} size={44} level={levelFor(m.points)} link={false} />
                <div className="min-w-0">
                  <div className="font-bold">{m.name}</div>
                  {m.bio && <div className="truncate text-[13px] text-mute">{m.bio}</div>}
                </div>
              </Link>
            ))}
          </div>
        </Section>
      )}
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="mb-2 text-[13px] font-bold uppercase tracking-wide text-mute">{title}</h2>
      {children}
    </section>
  );
}
