import fs from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";
import type { NextRequest } from "next/server";
import { SESSION_COOKIE, userFromToken, type User } from "@/lib/auth";
import { db, UPLOADS_DIR } from "@/lib/db";
import { lessonCourseFor } from "@/lib/access";

const TYPES: Record<string, string> = {
  ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp",
  ".gif": "image/gif", ".avif": "image/avif", ".mp4": "video/mp4", ".m4v": "video/mp4",
  ".mov": "video/quicktime", ".webm": "video/webm", ".pdf": "application/pdf",
  ".zip": "application/zip", ".txt": "text/plain; charset=utf-8", ".csv": "text/csv; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
};

/**
 * Si el archivo pertenece a lecciones (como vídeo o dentro del texto), solo lo puede abrir quien tenga
 * acceso a alguna de ellas: así un vídeo de un curso privado o de nivel no se ve copiando el enlace.
 * Se recuerda la respuesta un minuto para que adelantar un vídeo (muchas peticiones) no cueste nada.
 */
const g = globalThis as unknown as { __mediaAccess?: Map<string, { ok: boolean; at: number }> };
const memo = (g.__mediaAccess ??= new Map());
function canOpen(user: User, url: string): boolean {
  if (user.role === "admin") return true;
  const key = `${user.id}|${url}`;
  const hit = memo.get(key);
  if (hit && Date.now() - hit.at < 60_000) return hit.ok;
  const like = `%${url.replace(/[\\%_]/g, (c) => "\\" + c)}%`;
  const lessons = db
    .prepare("SELECT id FROM lessons WHERE video_url = ? OR content LIKE ? ESCAPE '\\' LIMIT 50")
    .all(url, like) as { id: string }[];
  const ok = lessons.length === 0 || lessons.some((l) => lessonCourseFor(user, l.id) !== null);
  if (memo.size > 5000) memo.clear();
  memo.set(key, { ok, at: Date.now() });
  return ok;
}

// Sirve los archivos subidos (solo a miembros con sesión). Soporta Range para que los vídeos se puedan adelantar.
export async function GET(req: NextRequest, ctx: RouteContext<"/media/[...path]">) {
  const parts = (await ctx.params).path;
  const isPublic = parts[0] === "public";
  if (!isPublic) {
    const user = userFromToken(req.cookies.get(SESSION_COOKIE)?.value);
    if (!user) return new Response("No autorizado", { status: 401 });
    if (!canOpen(user, `/media/${parts.map(encodeURIComponent).join("/")}`)) return new Response("No tienes acceso a este archivo", { status: 403 });
  }
  const file = path.resolve(UPLOADS_DIR, ...parts);
  if (!file.startsWith(UPLOADS_DIR + path.sep)) return new Response("No encontrado", { status: 404 });

  let stat: fs.Stats;
  try {
    stat = fs.statSync(file);
    if (!stat.isFile()) throw new Error();
  } catch {
    return new Response("No encontrado", { status: 404 });
  }

  const ext = path.extname(file).toLowerCase();
  const headers: Record<string, string> = {
    "Content-Type": TYPES[ext] ?? "application/octet-stream",
    "Accept-Ranges": "bytes",
    "Cache-Control": `${isPublic ? "public" : "private"}, max-age=31536000, immutable`,
    "X-Content-Type-Options": "nosniff",
  };
  if (!TYPES[ext]?.startsWith("image/") && !TYPES[ext]?.startsWith("video/")) {
    headers["Content-Disposition"] = "attachment";
  }

  const range = req.headers.get("range");
  const m = range?.match(/bytes=(\d*)-(\d*)/);
  if (m && (m[1] || m[2])) {
    let start = m[1] ? Number(m[1]) : stat.size - Number(m[2]);
    let end = m[1] && m[2] ? Number(m[2]) : stat.size - 1;
    start = Math.max(0, start);
    end = Math.min(end, stat.size - 1);
    if (start > end) {
      return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${stat.size}` } });
    }
    const stream = Readable.toWeb(fs.createReadStream(file, { start, end })) as ReadableStream;
    return new Response(stream, {
      status: 206,
      headers: { ...headers, "Content-Range": `bytes ${start}-${end}/${stat.size}`, "Content-Length": String(end - start + 1) },
    });
  }
  const stream = Readable.toWeb(fs.createReadStream(file)) as ReadableStream;
  return new Response(stream, { headers: { ...headers, "Content-Length": String(stat.size) } });
}
