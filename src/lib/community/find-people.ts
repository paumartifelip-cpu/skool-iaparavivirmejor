/**
 * Buscador de miembros. Tiene que encontrar a la persona aunque se escriba mal su nombre:
 * sin tildes, a medias, con faltas (b/v, h, ll/y, c/z/s), con letras cambiadas, pegado, al revés o con su diminutivo (Pepe = José).
 * Lo seguro va en `found`; lo que solo se parece, aparte, en `similar`. Prueba: npm run test:miembros
 */
import { distance, norm, sound } from "@/lib/search/engine";

export type Person = { name: string; location?: string | null; bio?: string | null; /** Solo llega si quien mira es admin. */ email?: string | null };

/** En cada grupo, cualquiera encuentra a los demás (sin tildes). */
const NICKS = [
  "jose pepe pep josep chepe", "francisco paco fran curro kiko quico pancho francesc cesc francisca paca paqui", "ignacio nacho inaki ignasi", "jesus chus chuy suso",
  "manuel manolo manu lolo manel", "manuela manoli manuela", "dolores lola loli", "concepcion concha conchi conchita", "maria mari mery", "rosario charo", "pilar pili",
  "mercedes merche meche", "enrique quique kike enric", "eduardo edu eduard lalo", "antonio toni tono antoni antonia", "alejandro alex ale alejandra sandra", "guillermo guille memo guillem",
  "luis lucho lluis", "juan joan juanito", "pablo pau", "pedro pere perico", "roberto rober beto", "alberto berto beto", "rafael rafa", "ramon moncho", "santiago santi yago", "sebastian sebas",
  "fernando fer nando fernanda", "gabriel gabi gabriela", "daniel dani daniela", "javier javi xavier xavi", "miguel mike miki miquel", "isabel isa chabela", "teresa tere maite mayte", "montserrat montse",
  "cristina cris christian cristian", "beatriz bea", "patricia patri paty", "susana susi", "victoria vicky viky", "encarnacion encarna encarni", "milagros mila", "josefa pepa fina josefina", "jorge jordi",
  "andres andreu", "marcos marc", "esteban esteve", "tomas tommy", "nicolas nico", "leonardo leo", "maximiliano maxi max", "gonzalo gonza", "ricardo richi", "consuelo chelo", "asuncion asun", "inmaculada inma",
].map((g) => g.split(" "));
const NICK = new Map<string, Set<string>>();
for (const g of NICKS) for (const w of g) for (const o of g) if (o !== w) (NICK.get(w) ?? NICK.set(w, new Set()).get(w)!).add(o);

const SMALL = new Set(["de", "del", "la", "las", "los", "el", "y", "i", "da", "do", "dos", "van", "von"]);
/** Cuántas letras puede estar mal escrita una palabra según lo larga que es. */
const slips = (n: number) => (n <= 2 ? 0 : n <= 5 ? 1 : n <= 8 ? 2 : 3);

/** Lo que se parece la palabra buscada a una del nombre: 1 es igual; 0, nada. Por encima de SURE no hay duda. */
const SURE = 0.7;
function close(q: string, d: string): number {
  if (q === d) return 1;
  if (d.startsWith(q)) return 0.96 - 0.06 * (1 - q.length / d.length);
  if (q.length < 2) return 0;
  const sq = sound(q);
  const sd = sound(d);
  if (sq && sq === sd) return 0.94;
  if (NICK.get(q)?.has(d)) return 0.86;
  if (sq.length >= 2 && sd.startsWith(sq)) return 0.84;
  if (q.length >= 3 && d.includes(q)) return 0.74;
  // Con alguna letra mal: entera…
  const max = slips(q.length);
  const near = (a: string, b: string, m: number) => (m ? distance(a, b, m) : 9);
  const e = Math.min(near(q, d, max), near(sq, sd, max) + 0.2);
  let best = e <= max + 0.2 ? 0.8 - (0.9 * e) / Math.max(q.length, d.length) : 0;
  // …o a medio escribir («guiyer» → «Guillermo»)
  if (q.length >= 4 && d.length > q.length) {
    const m = q.length >= 7 ? 2 : 1;
    const p = Math.min(near(q, d.slice(0, q.length), m), near(sq, sd.slice(0, sq.length), m) + 0.2);
    if (p <= m + 0.2) best = Math.max(best, 0.74 - (0.9 * p) / q.length);
  }
  // Si no empieza igual, es más fácil que sea otra persona
  return q[0] === d[0] || sq[0] === sd[0] ? best : best * 0.8;
}

const split = (s: string | null | undefined) => norm(s ?? "").split(" ").filter(Boolean);
type Ready<T> = { m: T; name: string[]; glued: string; place: string[]; bio: string[]; email: string };

/** Prepara la lista una vez, para que buscar mientras se escribe sea instantáneo. */
export function peopleIndex<T extends Person>(people: T[]): Ready<T>[] {
  return people.map((m) => {
    const name = split(m.name);
    return { m, name, glued: name.join(""), place: split(m.location), bio: split(m.bio).filter((w) => w.length > 3), email: (m.email ?? "").toLowerCase() };
  });
}

export function findPeople<T extends Person>(index: Ready<T>[], query: string): { found: T[]; similar: T[] } {
  const all = split(query);
  const big = all.filter((w) => !SMALL.has(w));
  const qs = (big.length ? big : all).slice(0, 8);
  if (!qs.length) return { found: [], similar: [] };
  const glued = all.join("");
  const mail = query.trim().toLowerCase();
  const scored = index.map((p) => {
    let sum = 0;
    let least = 1;
    for (const q of qs) {
      let s = 0;
      p.name.forEach((d, i) => (s = Math.max(s, close(q, d) + (i === 0 ? 0.02 : 0))));
      // La ciudad y lo que cuenta de sí valen, pero detrás del nombre
      for (const d of p.place) if (q.length >= 3) s = Math.max(s, close(q, d) * 0.8);
      if (q.length >= 4) for (const d of p.bio) if (d.startsWith(q)) s = Math.max(s, 0.71);
      sum += s;
      least = Math.min(least, s);
    }
    let score = sum / qs.length;
    // Todo junto: «anagarcia» → «Ana García»; «mari angel» → «Mariángel»
    if (glued.length >= 4) {
      const j = p.glued.startsWith(glued) || sound(p.glued).startsWith(sound(glued)) ? 0.93 : p.glued.includes(glued) ? 0.8 : all.length !== p.name.length ? close(glued, p.glued) : 0;
      if (j > score || (j >= SURE && least < SURE)) [score, least] = [j, j];
    }
    if (mail.length >= 3 && p.email && (p.email.startsWith(mail) || (mail.length >= 4 && p.email.includes(mail)))) [score, least] = [Math.max(score, 0.9), Math.max(least, 0.9)];
    return { m: p.m, score, least };
  });
  scored.sort((a, b) => b.score - a.score || a.m.name.localeCompare(b.m.name, "es"));
  const found = scored.filter((x) => x.least >= SURE);
  // Parecidos: todas las palabras suenan a algo suyo; si no hay nadie así, los que aciertan alguna
  const rest = scored.filter((x) => x.least < SURE);
  let similar = rest.filter((x) => x.least >= 0.45);
  if (!found.length && !similar.length) similar = rest.filter((x) => x.score >= 0.34);
  return { found: found.map((x) => x.m), similar: similar.slice(0, found.length ? 4 : 8).map((x) => x.m) };
}
