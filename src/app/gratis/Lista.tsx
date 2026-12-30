"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import type { ReactNode } from "react";
import Go from "@/components/ui/Go";
import { read, subscribe } from "./vistas";

type Props = { slug: string; title: string; lead: string; cover: ReactNode; titles: string[]; videos: (string | null)[]; main?: boolean };

/** Un curso: su tarjeta grande, con el botón que sigue por donde ibas, y sus clases en filas. Las que ya se han abierto en este móvil llevan «✓ Vista». */
export default function Lista({ slug, title, lead, cover, titles, videos, main }: Props) {
  const seen = useSyncExternalStore(subscribe, () => read(slug), () => "");
  const done = seen ? seen.split(",").map(Number) : [];
  const all = done.length >= titles.length;
  const next = titles.findIndex((_, i) => !done.includes(i + 1)) + 1 || 1;
  const H = main ? "h1" : "h2";
  return (
    <>
      <section className="gr-course">
        {cover}
        <div>
          <p className="gr-mute">{all ? "Ya lo has visto entero" : done.length ? "Sigue donde lo dejaste" : "Empieza por aquí"}</p>
          <H>{title}</H>
          <p>{lead}</p>
          <p className="gr-mute">{done.length ? `${done.length} de ${titles.length} clases` : `${titles.length} clases`}</p>
          {done.length > 0 && <span className="gr-bar"><i style={{ width: `${Math.max(4, (done.length / titles.length) * 100)}%` }} /></span>}
          <Link href={`/${slug}/${next}`} prefetch className="gr-go">{all ? "Repasar" : done.length ? `Seguir por la clase ${next}` : "Empezar"}</Link>
        </div>
      </section>
      <h2 className="gr-sub">Clases</h2>
      <ol className="gr-list">
        {titles.map((t, i) => (
          <li key={t}>
            <Link href={`/${slug}/${i + 1}`}>
              {videos[i] ? (
                <i className="gr-thumb">
                  {/* La miniatura pequeña de YouTube: unos 10 KB, y solo se baja al llegar a ella */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`https://i.ytimg.com/vi_webp/${videos[i]}/mqdefault.webp`} alt="" width={320} height={180} loading="lazy" decoding="async" />
                </i>
              ) : (
                <b aria-hidden="true">{i + 1}</b>
              )}
              <span>{videos[i] && <small>Clase {i + 1}</small>}{t}{done.includes(i + 1) && <em>✓ Vista</em>}</span>
              <Go />
            </Link>
          </li>
        ))}
      </ol>
    </>
  );
}
