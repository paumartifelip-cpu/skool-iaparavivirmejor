/**
 * ¿En qué curso va este vídeo? Compara las palabras de su título con las de cada módulo (curso, apartado, módulo y
 * títulos de sus lecciones) y ordena los módulos de más a menos parecido. Las palabras raras («Seedance») pesan más que
 * las que salen en todas partes («Google», «IA»). Sin servicios de fuera: son cuentas sobre los títulos de la escuela.
 */
export type SuggestModule = { id: string; course: string; module: string; shelf: string | null; lessons: string[]; fresh: boolean };

const STOP = new Set(
  "a al algo ahora ante antes asi aun con como cada cual cuando de del desde donde dos el ella en entre era es esa ese eso esta este esto estos fue ha hace hacer hacen hasta hay la las le lo los mas me mi mis muy nada no nos o para pero poder por porque puede pueden puedes que quien se ser si sin sobre son su sus tambien te tengo tiene tienes toda todas todo todos tras tu tus un una uno unos usar usarlo uso ya y yo nuevo nueva nuevos nuevas mejor mejores cosa cosas forma vez video videos parte clase tutorial completo completa the and for with how".split(" "),
);
export function words(t: string): string[] {
  return t
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/chat\s+gpt/g, "chatgpt")
    .replace(/holl?ywood/g, "video cine")
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 1 && !STOP.has(w) && !/^\d+$/.test(w))
    .map((w) => (w.length > 4 ? w.replace(/s$/, "") : w));
}

/** Prepara la escuela una vez y devuelve la función que ordena los módulos para un título (los que no se parecen en nada, fuera). */
export function suggester(modules: SuggestModule[]) {
  const docs = modules.map((m) => {
    const tf = new Map<string, number>();
    const add = (t: string, w: number) => words(t).forEach((x) => tf.set(x, (tf.get(x) ?? 0) + w));
    add(m.course, 3);
    if (m.module !== m.course) add(m.module, 2);
    if (m.shelf) add(m.shelf, 1);
    m.lessons.forEach((l) => add(l, 1));
    return { m, tf, len: [...tf.values()].reduce((a, b) => a + b, 0) };
  });
  const avg = docs.reduce((a, d) => a + d.len, 0) / Math.max(1, docs.length);
  const df = new Map<string, number>();
  for (const d of docs) for (const w of d.tf.keys()) df.set(w, (df.get(w) ?? 0) + 1);
  const idf = (w: string) => Math.log(1 + (docs.length - (df.get(w) ?? 0) + 0.5) / ((df.get(w) ?? 0) + 0.5));
  return (title: string) => {
    const q = [...new Set(words(title))];
    return docs
      .map((d) => {
        let s = 0;
        for (const w of q) {
          const f = d.tf.get(w);
          if (!f) continue;
          s += idf(w) * ((f * 2.2) / (f + 1.2 * (0.6 + 0.4 * (d.len / avg))));
        }
        // Donde se están colgando vídeos últimamente es más probable que vaya el siguiente
        return { id: d.m.id, score: s * (d.m.fresh ? 1.25 : 1) };
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score);
  };
}
