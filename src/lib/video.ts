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

/** HTML de un vídeo incrustado dentro del texto de una lección. */
export function embedHtml(raw: string): string | null {
  const e = toEmbed(raw);
  if (!e || e.type === "file") return null;
  return `<div class="video-embed"><iframe src="${e.src}" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowfullscreen></iframe></div><p><br></p>`;
}
