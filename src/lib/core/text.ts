// Utilidades de texto para HTML ya saneado (servidor y navegador).

const ENTITIES: Record<string, string> = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'", "&nbsp;": " " };

export function htmlToText(html: string): string {
  return html
    .replace(/<(br|\/p|\/h2|\/h3|\/li|\/blockquote|\/div)[^>]*>/gi, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (m) => ENTITIES[m] ?? m)
    .replace(/\s+/g, " ")
    .trim();
}

export function excerpt(html: string, max = 180): string {
  const t = htmlToText(html);
  return t.length > max ? t.slice(0, max).replace(/\s+\S*$/, "") + "…" : t;
}

/** Primera imagen o miniatura de vídeo de YouTube que aparezca en el HTML. */
export function firstThumb(html: string): string | null {
  const yt = html.match(/youtube(?:-nocookie)?\.com\/embed\/([\w-]{11})/);
  const img = html.match(/<img[^>]+src="([^"]+)"/);
  if (yt && (!img || html.indexOf(yt[0]) < html.indexOf(img[0]))) return `https://i.ytimg.com/vi/${yt[1]}/hqdefault.jpg`;
  return img ? img[1] : null;
}

/**
 * Versión sobria de un título para la vista clásica: quita numeración («01-»), emojis y símbolos
 * decorativos, y pasa las MAYÚSCULAS a tipo frase («01- EL DESPERTAR» → «El despertar»).
 */
export function formalTitle(title: string): string {
  let t = title
    .replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}\u{1F3FB}-\u{1F3FF}]/gu, "")
    .replace(/[|•·★☆✦✨]+/g, " ")
    .replace(/^\s*\d+\s*[-–—.:)]\s*/, "")
    .replace(/\s+/g, " ")
    .trim();
  const letters = t.replace(/[^\p{L}]/gu, "");
  if (letters && letters === letters.toUpperCase()) {
    const lower = t.toLocaleLowerCase("es");
    // Mantiene en mayúsculas siglas conocidas
    t = lower.charAt(0).toLocaleUpperCase("es") + lower.slice(1);
    t = t.replace(/\b(ia|gpt|chatgpt|ai|seo|cv|pdf|ceo)\b/gi, (m) => (m.toLowerCase() === "chatgpt" ? "ChatGPT" : m.toUpperCase()));
  }
  return t || title;
}

/** Miniatura de un vídeo de YouTube a partir de su enlace (watch, youtu.be, embed o shorts). */
export function videoThumb(url: string | null): string | null {
  if (!url) return null;
  const m = url.match(/(?:youtu\.be\/|[?&]v=|\/embed\/|\/shorts\/|\/live\/)([\w-]{11})/);
  return m ? `https://i.ytimg.com/vi/${m[1]}/hqdefault.jpg` : null;
}

const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/**
 * Convierte en enlace (que se puede pulsar) las direcciones escritas como texto, sin tocar las que ya son enlace
 * ni lo que hay dentro de etiquetas. Ej.: «mira https://instagram.com/x» → «mira <a href="…">https://instagram.com/x</a>».
 */
export function linkify(html: string): string {
  let inLink = 0;
  return html
    .split(/(<[^>]*>)/)
    .map((part) => {
      if (part.startsWith("<")) {
        if (/^<a\b/i.test(part)) inLink++;
        else if (/^<\/a>/i.test(part)) inLink = Math.max(0, inLink - 1);
        return part;
      }
      if (inLink) return part;
      return part.replace(/\bhttps?:\/\/[^\s<>"]+[^\s<>".,;:!?)\]'»]/gi, (raw) => {
        const url = raw.replace(/&amp;/g, "&");
        return `<a href="${esc(url)}">${raw}</a>`;
      });
    })
    .join("");
}
