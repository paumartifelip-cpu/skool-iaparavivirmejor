import fs from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";
import type { NextRequest } from "next/server";
import { SESSION_COOKIE, userFromToken } from "@/lib/auth";
import { UPLOADS_DIR } from "@/lib/db";

const TYPES: Record<string, string> = {
  ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp",
  ".gif": "image/gif", ".avif": "image/avif", ".mp4": "video/mp4", ".m4v": "video/mp4",
  ".mov": "video/quicktime", ".webm": "video/webm", ".pdf": "application/pdf",
  ".zip": "application/zip", ".txt": "text/plain; charset=utf-8", ".csv": "text/csv; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
};

// Sirve los archivos subidos (solo a miembros con sesión). Soporta Range para que los vídeos se puedan adelantar.
export async function GET(req: NextRequest, ctx: RouteContext<"/media/[...path]">) {
  const parts = (await ctx.params).path;
  const isPublic = parts[0] === "public";
  if (!isPublic && !userFromToken(req.cookies.get(SESSION_COOKIE)?.value)) {
    return new Response("No autorizado", { status: 401 });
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
