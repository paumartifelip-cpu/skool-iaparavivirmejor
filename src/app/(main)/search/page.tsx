import { Suspense } from "react";
import SearchBox from "@/components/layout/SearchBox";
import Link from "next/link";
import { requireUser } from "@/lib/auth/auth";
import { isStudyMode } from "@/lib/courses/view";
import { searchAll } from "@/lib/search/data";
import { VerMas } from "@/components/game/Movil";
import PageTitle from "@/components/layout/PageTitle";
import SearchRow from "@/components/layout/SearchParts";
import { listCertificates } from "@/lib/rewards/cards";
import { norm } from "@/lib/search/engine";

/** Móvil: los primeros resultados y, el resto, detrás de un botón. */
const FIRST = 8;

export default async function SearchPage({ searchParams }: PageProps<"/search">) {
  const user = await requireUser();
  const raw = (await searchParams).q;
  const q = (typeof raw === "string" ? raw : "").trim().slice(0, 100);
  const master = await isStudyMode();
  // «certificado», «diploma», «título»…: sus certificados de verdad, arriba del todo (o cómo se consiguen)
  const wantsCert = /\b(certif|diplom|acredit)/.test(norm(q));
  const [found, certs] = await Promise.all([
    q.length >= 2 ? searchAll({ isAdmin: user.role === "admin", master }, q) : [],
    wantsCert ? listCertificates(user.id) : [],
  ]);
  const hits = wantsCert ? found.filter((h) => h.item.id !== "certificados") : found;

  const row = (h: (typeof hits)[number]) => (
    <li key={h.item.h} className="max-sm:border-b max-sm:border-line max-sm:last:border-b-0">
      <Link href={h.item.h} prefetch={false} className="block rounded-2xl px-2 py-2.5 max-sm:py-3.5 hover:bg-page">
        <SearchRow item={h.item} words={h.w} text={h.text} />
      </Link>
    </li>
  );
  return (
    <div className="mx-auto max-w-3xl space-y-6 max-sm:space-y-4">
      {/* Por debajo de la barra de arriba: al bajar, el cuadro ya no la tapa (Pau, 17-12-2026) */}
      <div className="relative z-[1] flex md:hidden">
        <Suspense fallback={<div className="h-10 flex-1 rounded-full bg-black/[.05]" />}>
          <SearchBox who={`${user.role}:${master ? "master" : "aventura"}`} autoFocus={!q} />
        </Suspense>
      </div>
      <PageTitle
        eyebrow="Buscar"
        title={
          q ? (
            <>
              <span className="max-sm:hidden">Resultados para </span>«{q}» <span className="font-normal text-mute">({hits.length})</span>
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
          <p className="mt-1 text-[14px] text-white/60">La pregunta exacta… esa la vas descubriendo en cada clase. No te olvides la toalla.</p>
        </div>
      )}
      {q.length < 2 && <p className="text-mute sm:hidden">Escribe una palabra arriba.</p>}
      {q.length < 2 && <p className="text-mute max-sm:hidden">Escribe al menos 2 letras en el buscador de arriba. Da igual si no pones tildes o te equivocas en una letra.</p>}
      {wantsCert && (
        <div className="rounded-3xl border border-line bg-white p-5 max-sm:p-4">
          <h2 className="text-[18px] font-semibold text-ink">🎓 Tus certificados</h2>
          {certs.length ? (
            <ul className="mt-2">
              {certs.map((c) => (
                <li key={c.id} className="max-sm:border-b max-sm:border-line max-sm:last:border-b-0">
                  <Link href={`/certificado/${c.id}`} prefetch={false} className="block rounded-2xl px-2 py-2.5 max-sm:py-3.5 text-[16px] text-ink hover:bg-page">
                    Certificado de «{c.title}» <span className="text-mute">›</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-[16px] leading-snug text-ink-2">
              Todavía no tienes ninguno. Te lo damos al terminar todas las lecciones de un curso: entonces sale aquí, para verlo, imprimirlo o ponerlo en LinkedIn.
            </p>
          )}
          <Link href="/classroom" className="mt-3 inline-flex min-h-12 items-center rounded-full bg-ink px-5 text-[16px] font-semibold text-white">
            Ir a mis cursos
          </Link>
        </div>
      )}
      {q.length >= 2 && hits.length === 0 && !wantsCert && !/^42$/.test(q) && <p className="text-mute">No hay nada con «{q}». Prueba con otra palabra.</p>}

      {hits.length > 0 && (
        <ul className="rounded-3xl border border-line bg-white p-2 max-sm:p-1.5">
          {hits.slice(0, FIRST).map(row)}
          {hits.length > FIRST && <VerMas label="Ver más resultados">{hits.slice(FIRST).map(row)}</VerMas>}
        </ul>
      )}
    </div>
  );
}
