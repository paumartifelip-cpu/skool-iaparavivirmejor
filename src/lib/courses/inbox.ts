import "server-only";
import { db } from "@/lib/core/db";
import { cached } from "@/lib/core/memo";
import { suggester } from "@/lib/courses/suggest";
import { toEmbed, youTubeId } from "@/lib/courses/video";

/**
 * Colgar vídeos (solo Pau): los últimos de su canal que aún no están en ningún curso, y los enlaces que pegue.
 * Fuentes oficiales y públicas: la lista RSS del canal y el oEmbed de YouTube, Vimeo y Loom (título de un enlace).
 */
const CHANNEL = "UCxcTMDCC4UlU8PjfCN4T_1g";
const SKIP_KEY = "videos_no_colgar";

export type InboxModule = {
  id: string;
  title: string;
  courseId: string;
  course: string;
  /** El curso está en borrador: los alumnos aún no lo ven */
  draft: boolean;
  /** Si sus lecciones van numeradas («17. Título»), el número que le toca a la siguiente */
  next: string | null;
};
export type InboxVideo = {
  key: string;
  url: string;
  title: string;
  thumb: string | null;
  /** Cuándo se publicó en YouTube (ms) */
  at: number | null;
  short: boolean;
  /** Ya está en estos cursos */
  placed: { lessonId: string; courseId: string; course: string }[];
  skipped: boolean;
  /** Módulos que más se parecen, de mejor a peor */
  suggest: string[];
  /** Algo que conviene saber antes de colgarlo */
  warn: string | null;
};

type Row = { id: string | null; title: string | null; video_url: string | null; created_at: string | null; mid: string; module: string; cid: string; course: string; shelf: string | null; published: number };

async function school() {
  const rows = (await db
    .prepare(
      `SELECT l.id, l.title, l.video_url, l.created_at, m.id AS mid, m.title AS module, c.id AS cid, c.title AS course, c.shelf, c.published
       FROM courses c JOIN modules m ON m.course_id = c.id LEFT JOIN lessons l ON l.module_id = m.id ORDER BY c.position, c.created_at, m.position, l.position`,
    )
    .all()) as Row[];
  const fresh = new Date(Date.now() - 45 * 864e5).toISOString().slice(0, 10);
  const mods = new Map<string, { row: Row; lessons: string[]; fresh: boolean }>();
  const where = new Map<string, InboxVideo["placed"]>();
  for (const r of rows) {
    const m = mods.get(r.mid) ?? { row: r, lessons: [], fresh: false };
    mods.set(r.mid, m);
    if (!r.id) continue;
    m.lessons.push(r.title ?? "");
    if ((r.created_at ?? "") > fresh) m.fresh = true;
    const key = r.video_url ? keyOf(r.video_url) : null;
    if (key) where.set(key, [...(where.get(key) ?? []), { lessonId: r.id, courseId: r.cid, course: r.course }]);
  }
  const list = [...mods.values()];
  const rank = suggester(list.map((m) => ({ id: m.row.mid, course: m.row.course, module: m.row.module, shelf: m.row.shelf, lessons: m.lessons, fresh: m.fresh })));
  const modules: InboxModule[] = list.map((m) => ({ id: m.row.mid, title: m.row.module, courseId: m.row.cid, course: m.row.course, draft: !m.row.published, next: nextNumber(m.lessons) }));
  // Un módulo por curso entre las sugerencias: tres opciones distintas de verdad
  const courseOf = new Map(modules.map((m) => [m.id, m.courseId]));
  const suggest = (title: string) => {
    const seen = new Set<string>();
    return rank(title)
      .filter((x) => !seen.has(courseOf.get(x.id)!) && seen.add(courseOf.get(x.id)!))
      .slice(0, 3)
      .map((x) => x.id);
  };
  return { modules, where, suggest };
}

/** «17. », «18. »…: si casi todas las lecciones llevan número delante, el siguiente (con los mismos ceros). */
function nextNumber(titles: string[]): string | null {
  const nums = titles.map((t) => t.match(/^(\d{1,3})\. /)?.[1]).filter((x): x is string => !!x);
  if (nums.length < 2 || nums.length < titles.length * 0.6) return null;
  const pad = Math.max(...nums.map((n) => (n.startsWith("0") ? n.length : 1)));
  return `${String(Math.max(...nums.map(Number)) + 1).padStart(pad, "0")}. `;
}

/** El mismo vídeo con otro enlace (youtu.be, shorts, con minuto…) es el mismo. */
export const keyOf = (url: string) => youTubeId(url) ?? toEmbed(url)?.src ?? null;

const text = (s: string) =>
  s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");

type Feed = { id: string; title: string; at: number; short: boolean }[];
async function readFeed(): Promise<Feed> {
  const r = await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${CHANNEL}`, { cache: "no-store", signal: AbortSignal.timeout(7000) });
  if (!r.ok) throw new Error(`YouTube ha contestado ${r.status}`);
  const xml = await r.text();
  const out: Feed = [];
  for (const e of xml.split("<entry>").slice(1)) {
    const id = e.match(/<yt:videoId>([\w-]{11})</)?.[1];
    if (!id) continue;
    out.push({ id, title: text(e.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? ""), at: Date.parse(e.match(/<published>([^<]+)</)?.[1] ?? "") || 0, short: e.includes(`/shorts/${id}`) });
  }
  return out;
}
const feed = () => cached("canal:youtube", 120_000, readFeed);

const thumbOf = (url: string) => {
  const id = youTubeId(url);
  return id ? `https://i.ytimg.com/vi/${id}/mqdefault.jpg` : null;
};

export async function skippedVideos(): Promise<string[]> {
  const r = (await db.prepare("SELECT value FROM app_meta WHERE key = ?").get(SKIP_KEY)) as { value: string } | undefined;
  try {
    const l = JSON.parse(r?.value ?? "[]");
    return Array.isArray(l) ? l.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}
export async function setSkipped(id: string, on: boolean) {
  const l = (await skippedVideos()).filter((x) => x !== id);
  if (on) l.push(id);
  await db.prepare("INSERT INTO app_meta (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value").run(SKIP_KEY, JSON.stringify(l.slice(-300)));
}

/** Los últimos vídeos del canal, con su curso sugerido. Si YouTube no contesta, la página sale igual y se puede pegar el enlace. */
export async function channelInbox(): Promise<{ modules: InboxModule[]; videos: InboxVideo[]; error: boolean }> {
  const [s, skip, list] = await Promise.all([
    school(),
    skippedVideos(),
    feed().catch((e) => {
      console.error("[colgar] canal", e);
      return null;
    }),
  ]);
  const videos = (list ?? []).map((v): InboxVideo => {
    const url = `https://www.youtube.com/watch?v=${v.id}`;
    return { key: v.id, url, title: v.title, thumb: thumbOf(url), at: v.at, short: v.short, placed: s.where.get(v.id) ?? [], skipped: skip.includes(v.id), suggest: s.suggest(v.title), warn: null };
  });
  return { modules: s.modules, videos, error: !list };
}

/** Título de un enlace, preguntando a la propia web del vídeo. */
async function titleOf(url: string): Promise<{ title: string; warn: string | null }> {
  const yt = youTubeId(url);
  const clean = yt ? `https://www.youtube.com/watch?v=${yt}` : url;
  const host = yt ? "https://www.youtube.com/oembed" : /vimeo\.com/.test(url) ? "https://vimeo.com/api/oembed.json" : /loom\.com/.test(url) ? "https://www.loom.com/v1/oembed" : null;
  if (!host) return { title: "", warn: null };
  try {
    const r = await fetch(`${host}?format=json&url=${encodeURIComponent(clean)}`, { cache: "no-store", signal: AbortSignal.timeout(7000) });
    if (r.status === 401 || r.status === 403) return { title: "", warn: "Este vídeo es privado o no deja verse en otras webs: los alumnos no lo verían. Ponlo en «No listado» en YouTube." };
    if (r.status === 404 || r.status === 400) return { title: "", warn: "Este vídeo no existe o se ha borrado. Mira si el enlace está entero." };
    if (!r.ok) return { title: "", warn: null };
    return { title: String(((await r.json()) as { title?: unknown }).title ?? "").slice(0, 200), warn: null };
  } catch {
    return { title: "", warn: null };
  }
}

/** Los enlaces de vídeo de un texto pegado (uno o muchos, con lo que sea alrededor), listos para colgar. */
export async function linksInbox(raw: string): Promise<InboxVideo[]> {
  const urls = new Map<string, string>();
  for (const m of raw.slice(0, 20_000).matchAll(/(?:https?:\/\/|www\.|(?:m\.)?youtube\.com\/|youtu\.be\/)[^\s<>"'«»]+/gi)) {
    const u = m[0].replace(/[).,;!?]+$/, "");
    const url = /^https?:/i.test(u) ? u : `https://${u}`;
    const key = keyOf(url);
    if (key && !urls.has(key)) urls.set(key, url);
    if (urls.size >= 30) break;
  }
  if (!urls.size) return [];
  const [s, titles] = await Promise.all([school(), Promise.all([...urls.values()].map(titleOf))]);
  return [...urls].map(([key, url], i) => ({ key, url, title: titles[i].title, thumb: thumbOf(url), at: null, short: false, placed: s.where.get(key) ?? [], skipped: false, suggest: titles[i].title ? s.suggest(titles[i].title) : [], warn: titles[i].warn }));
}
