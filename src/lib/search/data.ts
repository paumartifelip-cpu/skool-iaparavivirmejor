import "server-only";
import { db } from "@/lib/core/db";
import { cached } from "@/lib/core/memo";
import { htmlToText, postName } from "@/lib/core/text";
import { masterAbout, masterCourseTitle, masterLessonTitle, masterModuleTitle } from "@/lib/courses/master";
import { blend, buildIndex, norm, rank, textTerms, type Hit, type Index, type Item } from "@/lib/search/engine";

/** Las zonas de la web, con las palabras con las que la gente las busca. `game`: no existen en Master. */
const PAGES: (Omit<Item, "k"> & { game?: boolean })[] = [
  { id: "cursos", t: "Cursos", h: "/classroom", s: "Todos los cursos y lecciones", x: "entrar seguir continuar donde me quede siguiente clases aula lecciones formacion classroom mis cursos progreso" },
  { id: "comunidad", t: "Comunidad", h: "/community", s: "Publicaciones y preguntas", x: "preguntar dudas ayuda foro publicar escribir post comentarios grupo chat mensaje soporte novedades noticias" },
  { id: "calendario", t: "Calendario", h: "/calendar", s: "Las clases en directo", x: "agenda directo vivo zoom lunes horario hora fecha eventos proxima clase reunion" },
  { id: "miembros", t: "Miembros", h: "/members", s: "Quién hay en la escuela", x: "quien hay grupo comunidad alumnos companeros gente personas usuarios contactos" },
  { id: "mapa", t: "Mapa de miembros", h: "/map", s: "De dónde somos", x: "gente vive ubicacion ciudad pais donde viven cerca" },
  { id: "perfil", t: "Mi perfil", h: "/perfil", s: "Tu foto, tu nombre y tu contraseña", x: "poner mi foto cuenta cambiar contrasena clave password foto nombre correo email datos ajustes configuracion editar dispositivos sesion biografia" },
  { id: "suscripcion", t: "Mi suscripción", h: "/suscripcion", s: "Pagos, facturas y baja", x: "subscripcion pagar pago cuota cancelar baja darme borrarme factura recibo tarjeta renovar mensualidad precio plan anual" },
  { id: "certificados", t: "Mis certificados", h: "/search?q=certificados", s: "Te lo dan al terminar un curso", x: "certificado diploma titulo acreditacion credencial terminar acabar curso completado linkedin imprimir" },
  { id: "album", t: "Álbum", h: "/album", s: "Tus cromos", x: "cromos coleccion personajes cartas estampas pegatinas", game: true },
  { id: "juego", t: "Juego", h: "/juego", s: "La vuelta al mundo", x: "jugar mapa mundo paises conquistar equipo atacar partida vuelta", game: true },
  { id: "como", t: "Cómo se juega", h: "/juego/como", s: "Las normas del juego", x: "reglas normas instrucciones ayuda juego jugar", game: true },
  { id: "tienda", t: "Tienda", h: "/juego/tienda", s: "Gasta tus monedas", x: "comprar monedas sobres puntos canjear premios recompensas", game: true },
  { id: "objetivos", t: "Objetivos", h: "/juego/objetivos", s: "Premios, logros y racha", x: "premios logros racha misiones retos metas cofre recompensas medallas nivel puntos", game: true },
  { id: "pasaporte", t: "Tu pasaporte", h: "/juego/pasaporte", s: "Tu nivel y sus premios", x: "nivel premios experiencia puntos", game: true },
  { id: "personajes", t: "Mis personajes", h: "/juego/personajes", s: "Tu equipo para el juego", x: "equipo habilidades cartas", game: true },
];

const num = (t: string) => norm(t).replace(/^(\d+ )+/, "");
type Who = { isAdmin: boolean; master: boolean };

/** Todo lo que se puede encontrar por su nombre. Es igual para todos los alumnos: se guarda un minuto en memoria. */
export function searchItems({ isAdmin, master }: Who): Promise<Item[]> {
  return cached(
    `buscador:${isAdmin ? 1 : 0}:${master ? 1 : 0}`,
    60_000,
    async () => {
      const pub = isAdmin ? "" : "AND c.published = 1 AND c.access != 'private'";
      const [courses, lessons, posts, members] = await Promise.all([
        db.prepare(`SELECT c.id, c.title, c.formal_title, c.description, c.cover, c.shelf, c.access FROM courses c WHERE TRUE ${pub} ORDER BY c.position, c.id`).all() as Promise<
          { id: string; title: string; formal_title: string | null; description: string; cover: string | null; shelf: string | null; access: string }[]
        >,
        db
          .prepare(
            `SELECT l.id, l.title, l.course_id, l.video_url, l.module_id, m.title AS module FROM lessons l JOIN courses c ON c.id = l.course_id JOIN modules m ON m.id = l.module_id
             WHERE TRUE ${isAdmin ? "" : "AND l.published = 1"} ${pub} ORDER BY c.position, m.position, l.position, l.id`,
          )
          .all() as Promise<{ id: string; title: string; course_id: string; video_url: string | null; module_id: string; module: string }[]>,
        db.prepare("SELECT p.id, p.title, LEFT(p.body, 1500) AS body, u.name FROM posts p JOIN users u ON u.id = p.user_id ORDER BY p.created_at DESC LIMIT 400").all() as Promise<{ id: string; title: string; body: string; name: string }[]>,
        db.prepare("SELECT id, name, avatar, location FROM users ORDER BY created_at LIMIT 2000").all() as Promise<{ id: string; name: string; avatar: string | null; location: string | null }[]>,
      ]);
      const byId = new Map(courses.map((c) => [c.id, c]));
      const formal = (id: string, f?: string | null) => masterCourseTitle(id) || f || undefined;
      const size = new Map<string, number>();
      for (const l of lessons) size.set(l.course_id, (size.get(l.course_id) ?? 0) + 1);
      // La misma clase está a veces en dos cursos: sale una vez, en el curso más pequeño (el que va de eso)
      const keep = new Map<string, (typeof lessons)[number]>();
      const better = (a: (typeof lessons)[number], b: (typeof lessons)[number]) => {
        const open = (l: typeof a) => (byId.get(l.course_id)?.access === "open" ? 0 : 1);
        return open(a) - open(b) || size.get(a.course_id)! - size.get(b.course_id)!;
      };
      for (const l of lessons) {
        const name = num(l.title);
        const key = name.split(" ").length >= 3 ? name : `${name}|${l.video_url ?? l.id}`;
        const was = keep.get(key);
        if (!was || (was.course_id !== l.course_id && better(l, was) < 0)) keep.set(key, l);
        else if (was.course_id === l.course_id) keep.set(`${key}|${l.id}`, l); // dos partes con el mismo nombre en un curso
      }
      const items: Item[] = PAGES.filter((p) => !master || !p.game).map(({ id, t, h, s, x }) => ({ k: "pagina", id, t, h, s, x }));
      for (const c of courses) {
        const f = formal(c.id, c.formal_title);
        items.push({
          k: "curso",
          id: c.id,
          t: (master && f) || c.title,
          a: master ? c.title : f,
          h: `/classroom/${c.id}`,
          s: c.shelf ?? undefined,
          x: `${c.description} ${masterAbout(c.id)}`.replace(/\s+/g, " ").slice(0, 500),
          i: c.cover,
        });
      }
      const kept = new Set(keep.values());
      for (const l of lessons) {
        if (!kept.has(l)) continue;
        const c = byId.get(l.course_id)!;
        const f = masterLessonTitle(l.id);
        items.push({
          k: "leccion",
          id: l.id,
          t: (master && f) || l.title,
          a: master ? l.title : f,
          h: `/classroom/${c.id}?md=${l.id}`,
          s: (master && formal(c.id, c.formal_title)) || c.title,
          x: (master && masterModuleTitle(l.module_id)) || l.module,
        });
      }
      for (const p of posts) items.push({ k: "post", id: p.id, t: postName(p), h: `/community/${p.id}`, s: p.name });
      for (const m of members) items.push({ k: "miembro", id: m.id, t: m.name, h: `/members/${m.id}`, s: m.location ?? undefined, i: m.avatar });
      return items;
    },
    ["courses", "lessons", "modules", "posts", "users"],
  );
}

const indexes = new WeakMap<Item[], Index>();
async function searchIndex(who: Who): Promise<Index> {
  const items = await searchItems(who);
  let ix = indexes.get(items);
  if (!ix) indexes.set(items, (ix = buildIndex(items)));
  return ix;
}

// Con tildes o sin ellas: «a» busca a, á y à. Antes se quitaban las tildes a todas las clases en cada búsqueda
// (2 millones de letras) y era casi todo lo que tardaba: 210 ms, y así 30 (02-01-2027).
const ACCENTS: Record<string, string> = { a: "[aáà]", e: "[eéè]", i: "[iíì]", o: "[oóò]", u: "[uúüù]", n: "[nñ]", c: "[cç]" };
const anyAccent = (form: string) => form.replace(/[aeiounc]/g, (c) => ACCENTS[c]);

/** Trozo del texto donde sale lo que se buscaba. */
function around(html: string, forms: string[]): string {
  const text = htmlToText(html);
  const flat = text.toLowerCase().normalize("NFC").replace(/[áéíóúüñàèìòùç]/g, (c) => c.normalize("NFD")[0]);
  const at = flat.length === text.length ? flat.search(new RegExp(`(?<![a-z0-9])(${forms.join("|")})`)) : 0;
  const from = at > 50 ? text.indexOf(" ", at - 40) + 1 : 0;
  const cut = text.slice(from, from + 150).replace(/[\uD800-\uDBFF]$/, "").replace(/\s+\S*$/, "");
  return (from ? "…" : "") + cut + (from + 150 < text.length ? "…" : "");
}

export type Found = Hit & { text?: string };

/** Lo que aparece dentro del texto de las lecciones y de las publicaciones. */
export async function searchInside(who: Who, q: string, limit = 8): Promise<Found[]> {
  const index = await searchIndex(who);
  const terms = textTerms(index, q);
  if (!terms.length) return [];
  const params: (string | number)[] = [];
  // Solo letras y números (norm): no hay nada que escapar en la expresión
  const res = terms.map((t) => {
    params.push(`\\m(${t.forms.map(anyAccent).join("|")})`);
    return `?${params.length}`;
  });
  const counts = res.map((p, i) => `regexp_count(n, ${p}, 1, 'i') AS n${i}`).join(", ");
  const any = res.map((p) => `n ~* ${p}`).join(" OR ");
  type Row = { id: string; size: number } & Record<string, number>;
  const scan = async (from: string, max: number) => {
    // Empieza por SELECT (y no por WITH): si no, db.ts cree que escribe y olvida el índice del buscador en cada búsqueda
    const rows = (await db.prepare(`SELECT * FROM (WITH z AS MATERIALIZED (${from}) SELECT id, length(n) AS size, ${counts} FROM z WHERE ${any}) x`).all(...params)) as Row[];
    // Pesan más las palabras raras y los textos que hablan de eso de verdad (no los larguísimos que lo nombran todo)
    const idf = terms.map((t, i) => t.weight * Math.log(1 + total / (1 + rows.filter((r) => r[`n${i}`]).length)));
    const top = idf.reduce((a, b) => a + b, 0) || 1;
    return rows
      .map((r) => {
        let s = 0;
        let got = 0;
        terms.forEach((_, i) => {
          const c = r[`n${i}`];
          if (c) {
            s += (idf[i] * c) / (c + 0.4 + r.size / 3000);
            got += idf[i];
          }
        });
        return { id: r.id, score: (s / top) * (0.4 + (0.6 * got) / top), full: got > top * 0.85 };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, max);
  };
  const total = index.items.length;
  const [lessons, posts] = await Promise.all([
    scan(
      `SELECT l.id, l.title || ' ' || c.title || ' ' || l.content AS n FROM lessons l JOIN courses c ON c.id = l.course_id
       WHERE ${who.isAdmin ? "TRUE" : "l.published = 1 AND c.published = 1 AND c.access = 'open'"}`,
      limit * 2,
    ),
    scan(`SELECT p.id, p.title || ' ' || p.body AS n FROM posts p`, Math.ceil(limit / 2)),
  ]);
  const byKey = new Map(index.items.map((i) => [`${i.k}:${i.id}`, i]));
  const pick = (kind: "leccion" | "post", rows: typeof lessons, max: number) =>
    rows
      .flatMap((r) => {
        const item = byKey.get(`${kind}:${r.id}`);
        return item ? [{ item, score: r.score, w: [] as string[], full: r.full }] : [];
      })
      .slice(0, max);
  const hits = [...pick("leccion", lessons, limit), ...pick("post", posts, Math.ceil(limit / 2))].sort((a, b) => b.score - a.score).filter((h, _, all) => h.score >= all[0].score * 0.4);
  if (!hits.length) return [];
  // El trozo de texto, solo de las que se van a enseñar
  const marks = hits.map(() => "?").join(",");
  const bodies = (await db
    .prepare(`SELECT id, content AS body FROM lessons WHERE id IN (${marks}) UNION ALL SELECT id, body FROM posts WHERE id IN (${marks})`)
    .all(...hits.map((h) => h.item.id), ...hits.map((h) => h.item.id))) as { id: string; body: string }[];
  const body = new Map(bodies.map((b) => [b.id, b.body]));
  const forms = terms.flatMap((t) => t.forms);
  return hits.map((h) => ({ ...h, text: around(body.get(h.item.id) ?? "", forms) }));
}

/** Búsqueda completa (la página de resultados): por nombre y, detrás, por dentro de las clases. */
export async function searchAll(who: Who, q: string, limit = 40): Promise<Found[]> {
  const index = await searchIndex(who);
  return blend(rank(index, q, limit), await searchInside(who, q, 14), limit);
}
