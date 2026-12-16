import { Suspense } from "react";
import SearchBox from "@/components/layout/SearchBox";
import Link from "next/link";
import { requireUser } from "@/lib/auth/auth";
import { isStudyMode } from "@/lib/courses/view";
import { searchAll } from "@/lib/search/data";
import PageTitle from "@/components/layout/PageTitle";
import SearchRow from "@/components/layout/SearchParts";

export default async function SearchPage({ searchParams }: PageProps<"/search">) {
  const user = await requireUser();
  const raw = (await searchParams).q;
  const q = (typeof raw === "string" ? raw : "").trim().slice(0, 100);
  const master = await isStudyMode();
  const hits = q.length >= 2 ? await searchAll({ isAdmin: user.role === "admin", master }, q) : [];

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex md:hidden">
        <Suspense fallback={<div className="h-10 flex-1 rounded-full bg-black/[.05]" />}>
          <SearchBox who={`${user.role}:${master ? "master" : "aventura"}`} autoFocus={!q} />
        </Suspense>
      </div>
      <PageTitle
        eyebrow="Buscar"
        title={
          q ? (
            <>
              Resultados para «{q}» <span className="font-normal text-mute">({hits.length})</span>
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
      {q.length < 2 && <p className="text-mute">Escribe al menos 2 letras en el buscador de arriba. Da igual si no pones tildes o te equivocas en una letra.</p>}
      {q.length >= 2 && hits.length === 0 && !/^42$/.test(q) && <p className="text-mute">No hay nada con «{q}». Prueba con otra palabra.</p>}

      {hits.length > 0 && (
        <ul className="rounded-3xl border border-line bg-white p-2">
          {hits.map((h) => (
            <li key={h.item.h}>
              <Link href={h.item.h} prefetch={false} className="block rounded-2xl px-2 py-2.5 hover:bg-page">
                <SearchRow item={h.item} words={h.w} text={h.text} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
