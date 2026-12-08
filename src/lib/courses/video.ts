export type Embed =
  | { type: "youtube"; id: string; start: number; src: string; thumb: string }
  | { type: "iframe"; src: string }
  | { type: "file"; src: string };

function parseStart(v: string | null): number {
  if (!v) return 0;
  if (/^\d+$/.test(v)) return Number(v);
  const m = v.match(/(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?/);
  return m ? Number(m[1] || 0) * 3600 + Number(m[2] || 0) * 60 + Number(m[3] || 0) : 0;
}

/** Devuelve el id de un vídeo de YouTube a partir de casi cualquier enlace (o null). */
export function youTubeId(raw: string): string | null {
  const text = raw.trim();
  if (/^[\w-]{11}$/.test(text)) return text;
  let u: URL;
  try {
    u = new URL(text.startsWith("http") ? text : `https://${text}`);
  } catch {
    return null;
  }
  const host = u.hostname.replace(/^(www|m|music)\./, "");
  let id: string | null | undefined = null;
  if (host === "youtu.be") id = u.pathname.split("/")[1];
  else if (host === "youtube.com" || host === "youtube-nocookie.com")
    id = u.searchParams.get("v") ?? u.pathname.match(/\/(?:embed|shorts|live|v)\/([\w-]{11})/)?.[1];
  return id && /^[\w-]{11}$/.test(id) ? id : null;
}

/** Convierte un enlace de vídeo (YouTube, Vimeo, Loom, Wistia, Drive o archivo subido) en algo reproducible. */
export function toEmbed(raw: string): Embed | null {
  const url = raw?.trim();
  if (!url) return null;
  if (url.startsWith("/media/")) return { type: "file", src: url };

  const yt = youTubeId(url);
  if (yt) {
    let start = 0;
    try {
      const u = new URL(url.startsWith("http") ? url : `https://${url}`);
      start = parseStart(u.searchParams.get("t") ?? u.searchParams.get("start"));
    } catch {}
    const params = new URLSearchParams({ rel: "0", modestbranding: "1", playsinline: "1" });
    if (start) params.set("start", String(start));
    return {
      type: "youtube",
      id: yt,
      start,
      src: `https://www.youtube-nocookie.com/embed/${yt}?${params}`,
      thumb: `https://i.ytimg.com/vi/${yt}/maxresdefault.jpg`,
    };
  }

  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  const host = u.hostname.replace(/^www\./, "");
  if (host.endsWith("vimeo.com")) {
    const id = u.pathname.match(/(\d{5,})/)?.[1];
    if (id) return { type: "iframe", src: `https://player.vimeo.com/video/${id}` };
  }
  if (host.endsWith("loom.com")) {
    const id = u.pathname.match(/\/(?:share|embed)\/([^/?]+)/)?.[1];
    if (id) return { type: "iframe", src: `https://www.loom.com/embed/${id}` };
  }
  if (host.endsWith("wistia.com") || host.endsWith("wi.st")) {
    const id = u.pathname.match(/\/medias\/([^/?]+)/)?.[1];
    if (id) return { type: "iframe", src: `https://fast.wistia.net/embed/iframe/${id}` };
  }
  if (host === "drive.google.com") {
    const id = u.pathname.match(/\/file\/d\/([^/]+)/)?.[1];
    if (id) return { type: "iframe", src: `https://drive.google.com/file/d/${id}/preview` };
  }
  if (/\.(mp4|webm|mov|m4v)$/i.test(u.pathname)) return { type: "file", src: url };
  return null;
}

/**
 * Publicaciones públicas de redes sociales que se pueden ver dentro del texto (Instagram, X/Twitter, TikTok, Facebook).
 * Solo para el texto de lecciones y publicaciones; el vídeo principal de una lección sigue con toEmbed.
 */
export function socialEmbed(raw: string): { net: "ig" | "x" | "tt" | "fb"; src: string } | null {
  let u: URL;
  try {
    u = new URL(raw.trim());
  } catch {
    return null;
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") return null;
  const host = u.hostname.replace(/^(www\.|m\.|mobile\.)/, "");
  const path = u.pathname;
  if (host === "instagram.com") {
    const m = path.match(/^\/(?:[\w.]+\/)?(p|reel|reels|tv)\/([\w-]+)/);
    if (m) return { net: "ig", src: `https://www.instagram.com/${m[1] === "reels" ? "reel" : m[1]}/${m[2]}/embed/captioned/` };
  }
  if (host === "twitter.com" || host === "x.com") {
    const id = path.match(/\/status(?:es)?\/(\d+)/)?.[1];
    if (id) return { net: "x", src: `https://platform.twitter.com/embed/Tweet.html?id=${id}&lang=es&dnt=true` };
  }
  if (host === "tiktok.com") {
    const id = path.match(/\/video\/(\d{5,})/)?.[1];
    if (id) return { net: "tt", src: `https://www.tiktok.com/embed/v2/${id}?lang=es-ES` };
  }
  if (host === "facebook.com" || host === "fb.watch") {
    const clean = `https://www.facebook.com${path}${u.searchParams.get("v") ? `?v=${u.searchParams.get("v")}` : ""}`;
    const href = host === "fb.watch" ? u.href : clean;
    const video = host === "fb.watch" || /\/(videos|watch|reel)\b/.test(path);
    if (host === "fb.watch" || /\/(posts|videos|reel|photo|photos|permalink|watch|share)\b/.test(path) || u.searchParams.has("story_fbid"))
      return { net: "fb", src: `https://www.facebook.com/plugins/${video ? "video" : "post"}.php?href=${encodeURIComponent(href)}&show_text=true&width=500` };
  }
  return null;
}

/** HTML de un vídeo (o publicación de red social) incrustado dentro del texto de una lección o publicación. */
export function embedHtml(raw: string): string | null {
  const s = socialEmbed(raw);
  if (s)
    return `<div class="social-embed se-${s.net}"><iframe src="${s.src.replace(/&/g, "&amp;")}" allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe></div><p><br></p>`;
  const e = toEmbed(raw);
  if (!e || e.type === "file") return null;
  return `<div class="video-embed"><iframe src="${e.src}" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowfullscreen></iframe></div><p><br></p>`;
}
