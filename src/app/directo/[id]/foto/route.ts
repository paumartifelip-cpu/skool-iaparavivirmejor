import { getPublicEvent } from "@/lib/community/social";
import { readFile, safeKey } from "@/lib/core/files";

const TYPES: Record<string, string> = { ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".gif": "image/gif", ".avif": "image/avif" };

/**
 * La portada de una clase en directo, para quien no ha entrado en la escuela (WhatsApp y la página pública):
 * las portadas subidas viven en /media/image/…, que pide sesión. Solo sirve la portada de esa clase, nada más.
 */
export async function GET(_req: Request, ctx: RouteContext<"/directo/[id]/foto">) {
  const ev = await getPublicEvent((await ctx.params).id);
  const src = ev?.cover ?? "";
  if (!src.startsWith("/media/")) return new Response("No encontrado", { status: 404 });
  const key = safeKey(src.slice("/media/".length).split("/"));
  const type = TYPES[(/\.[a-z0-9]+$/i.exec(src)?.[0] ?? "").toLowerCase()];
  if (!key || !type) return new Response("No encontrado", { status: 404 });
  const f = await readFile(key);
  if (!f) return new Response("No encontrado", { status: 404 });
  return new Response(f.body, {
    headers: { "Content-Type": type, "Content-Length": String(f.size), "Cache-Control": "public, max-age=3600", "X-Content-Type-Options": "nosniff" },
  });
}
