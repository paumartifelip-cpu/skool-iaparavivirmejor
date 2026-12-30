import Link from "next/link";
import Go from "@/components/ui/Go";
import { cursos, isYouTube } from "@/lib/gratis/cursos";
import Lista from "./Lista";
import Portada from "./Portada";

/** La portada. Con un solo curso, enseña ya sus clases; con varios, se elige uno. */
export default async function GratisHome() {
  const all = (await cursos()) ?? [];
  const one = all.length === 1 ? all[0] : null;
  return (
    <main className="gr-main">
      <header className="gr-head">
        <p>Para empezar de cero,</p>
        <h1>Cursos gratis</h1>
        <p>Entra, elige una clase y dale al play. Sin registrarte y sin pagar nada.</p>
      </header>
      {one ? (
        <Lista slug={one.slug} title={one.title} lead={one.lead} cover={<Portada title={one.title} cover={one.cover} />} titles={one.lessons.map((l) => l.title)} videos={one.lessons.map((l) => (isYouTube(l.video) ? l.video! : null))} />
      ) : (
        <ul className="gr-courses">
          {all.map((c) => (
            <li key={c.slug}>
              <Link href={`/${c.slug}`}>
                <Portada title={c.title} cover={c.cover} />
                <span><span><b>{c.title}</b><small>{c.lessons.length} clases</small></span><Go /></span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
