import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import VideoPlayer from "@/components/courses/VideoPlayer";
import Go from "@/components/ui/Go";
import { OFFICIAL_URL } from "@/lib/core/site-url";
import { cursos, fileUrl, isYouTube } from "@/lib/gratis/cursos";
import Mensaje, { Vista } from "../../Mensaje";

type Props = { params: Promise<{ curso: string; clase: string }> };
const find = async (p: Props["params"]) => {
  const { curso, clase } = await p;
  const all = await cursos();
  if (!all) return null;
  const c = all.find((x) => x.slug === curso);
  const n = /^[1-9]\d?$/.test(clase) ? Number(clase) : 0;
  const l = c?.lessons[n - 1];
  if (!c || !l) notFound();
  return { c, l, n };
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const f = await find(params);
  return f ? { title: f.l.title, description: f.l.intro[0] } : {};
}

/** Las direcciones que salen en los textos de las clases se pueden tocar. */
const linked = (t: string) => t.split(/(claude\.ai\/[\w/]+)/).map((x, i) => (i % 2 ? <a key={i} href={`https://${x}`} target="_blank" rel="noopener noreferrer">{x}</a> : x));

export default async function GratisClase({ params }: Props) {
  const f = await find(params);
  if (!f) return null;
  const { c, l, n } = f;
  const next = c.lessons[n];
  return (
    <main className="gr-main gr-class">
      <Vista slug={c.slug} n={n} />
      <Link href={`/${c.slug}`} className="gr-back">‹ {c.title}</Link>
      <p className="gr-count">Clase {n} de {c.lessons.length}</p>
      <h1>{l.title}</h1>
      <div className="gr-video">
        {isYouTube(l.video) ? <VideoPlayer url={`https://youtu.be/${l.video}`} /> : <p>El vídeo de esta clase llega muy pronto.</p>}
      </div>
      <section className="gr-card">
        {l.intro.map((p) => <p key={p}>{linked(p)}</p>)}
        {l.help?.map((p) => <p key={p} className="gr-tip">{p}</p>)}
      </section>
      <section className="gr-card">
        <h2>Haz esto</h2>
        <ol className="gr-steps">{l.steps.map((s) => <li key={s}>{s}</li>)}</ol>
        {l.short && <p className="gr-tip"><b>¿Solo tienes 5 minutos?</b> {l.short}</p>}
      </section>
      {l.message && <Mensaje key={n} text={l.message} safety={l.safety} />}
      {l.files.length > 0 && (
        <section className="gr-card">
          <h2>Para descargar</h2>
          <ul className="gr-files">
            {l.files.map((x) => (
              <li key={x.id}><a href={fileUrl(x)} target="_blank" rel="noopener noreferrer"><span>{x.label}<small>{x.kind}</small></span><Go /></a></li>
            ))}
          </ul>
        </section>
      )}
      {next ? (
        <Link href={`/${c.slug}/${n + 1}`} prefetch className="gr-next"><span><small>Clase siguiente</small>{next.title}</span><Go /></Link>
      ) : (
        <section className="gr-card gr-end">
          <h2>Has llegado al final. ¡Enhorabuena!</h2>
          <p>Si quieres seguir aprendiendo, en la escuela completa hay muchos más cursos y una comunidad que te acompaña.</p>
          <a href={`${OFFICIAL_URL}/por-dentro`} className="gr-go">Ver la escuela por dentro</a>
        </section>
      )}
      {n > 1 && <Link href={`/${c.slug}/${n - 1}`} className="gr-back">‹ Clase anterior</Link>}
    </main>
  );
}
