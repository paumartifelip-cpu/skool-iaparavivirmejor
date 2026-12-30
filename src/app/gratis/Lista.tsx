"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { read, subscribe } from "./vistas";

/** Las clases de un curso, una debajo de otra. Las que ya se han abierto en este móvil llevan «Vista», y el botón grande sigue por donde ibas. */
export default function Lista({ slug, titles }: { slug: string; titles: string[] }) {
  const seen = useSyncExternalStore(subscribe, () => read(slug), () => "");
  const done = seen ? seen.split(",").map(Number) : [];
  const next = titles.findIndex((_, i) => !done.includes(i + 1)) + 1 || 1;
  return (
    <>
      <Link href={`/${slug}/${next}`} className="gr-go">{done.length && done.length < titles.length ? `Seguir por la clase ${next}` : done.length ? "Volver a empezar" : "Empezar la clase 1"}</Link>
      <ol className="gr-list">
        {titles.map((t, i) => (
          <li key={t}>
            <Link href={`/${slug}/${i + 1}`}>
              <b aria-hidden="true">{i + 1}</b>
              <span>{t}</span>
              {done.includes(i + 1) && <em>Vista ✓</em>}
            </Link>
          </li>
        ))}
      </ol>
    </>
  );
}
