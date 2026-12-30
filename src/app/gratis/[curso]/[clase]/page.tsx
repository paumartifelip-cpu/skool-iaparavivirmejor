import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { OFFICIAL_URL } from "@/lib/core/site-url";
import { cursos, fileUrl, videoUrl } from "@/lib/gratis/cursos";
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
      <Link href={`/${c.slug}`} className="gr-back">← {c.title}</Link>
      <p className="gr-count">Clase {n} de {c.lessons.length}</p>
      <h1>{l.title}</h1>
      <div className="gr-video">
        <iframe src={videoUrl(l.video)} title={`Vídeo: ${l.title}`} allow="autoplay; fullscreen; encrypted-media; picture-in-picture" allowFullScreen />
      </div>
      {l.intro.map((p) => <p key={p}>{linked(p)}</p>)}
      {l.help?.map((p) => <p key={p} className="gr-help">{p}</p>)}
      <h2>Haz esto</h2>
      <ol className="gr-steps">{l.steps.map((s) => <li key={s}>{s}</li>)}</ol>
      {l.short && <p className="gr-short"><b>¿Solo tienes 5 minutos?</b> {l.short}</p>}
      {l.files.length > 0 && (
        <>
          <h2>Para descargar</h2>
          <ul className="gr-files">
            {l.files.map((x) => (
              <li key={x.id}><a href={fileUrl(x)} target="_blank" rel="noopener noreferrer"><span>{x.label}</span><small>{x.kind}</small></a></li>
            ))}
          </ul>
        </>
      )}
      {l.message && <Mensaje key={n} text={l.message} />}
      {l.safety && <p className="gr-safe"><b>Importante:</b> {l.safety}</p>}
      {next ? (
        <Link href={`/${c.slug}/${n + 1}`} className="gr-next"><small>Clase siguiente</small>{next.title}</Link>
      ) : (
        <section className="gr-end">
          <h2>Has llegado al final. ¡Enhorabuena!</h2>
          <p>Si quieres seguir aprendiendo, en la escuela completa hay muchos más cursos y una comunidad que te acompaña.</p>
          <a href={`${OFFICIAL_URL}/por-dentro`} className="gr-go">Ver la escuela por dentro</a>
        </section>
      )}
      {n > 1 && <Link href={`/${c.slug}/${n - 1}`} className="gr-back">← Clase anterior</Link>}
    </main>
  );
}
