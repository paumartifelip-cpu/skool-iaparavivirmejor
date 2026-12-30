import Link from "next/link";
import { cursos } from "@/lib/gratis/cursos";
import Dibujo from "./Dibujo";
import Lista from "./Lista";

/** La portada. Con un solo curso, enseña ya sus clases; con varios, se elige uno. */
export default async function GratisHome() {
  const all = (await cursos()) ?? [];
  const one = all.length === 1 ? all[0] : null;
  return (
    <>
      <header className="gr-hero">
        <div>
          <h1>Cursos gratis para empezar de cero</h1>
          <p>Entra, elige una clase y dale al play. No hay que registrarse ni pagar nada.</p>
          <a href="#cursos" className="gr-go">Ver las clases</a>
        </div>
        <Dibujo />
      </header>
      <main id="cursos" className="gr-main">
        {one ? (
          <>
            <h2>{one.title}</h2>
            <p className="gr-lead">{one.lead}</p>
            <Lista slug={one.slug} titles={one.lessons.map((l) => l.title)} />
          </>
        ) : (
          <>
            <h2>Elige un curso</h2>
            <ul className="gr-courses">
              {all.map((c) => (
                <li key={c.slug}>
                  <Link href={`/${c.slug}`}>
                    <h3>{c.title}</h3>
                    <p>{c.lead}</p>
                    <b>{c.lessons.length} clases</b>
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </main>
    </>
  );
}
