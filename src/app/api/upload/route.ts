import fs from "node:fs";
import path from "node:path";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { NextRequest } from "next/server";
import { SESSION_COOKIE, userFromToken } from "@/lib/auth";
import { UPLOADS_DIR, newId } from "@/lib/db";
import { allow, LIMITS } from "@/lib/rate-limit";

const ALLOWED: Record<string, string[]> = {
  image: [".jpg", ".jpeg", ".png", ".webp", ".gif", ".avif"],
  // Imágenes que se ven sin iniciar sesión (portadas, logo, cromos), p. ej. al compartir en redes
  public: [".jpg", ".jpeg", ".png", ".webp", ".gif", ".avif"],
  video: [".mp4", ".mov", ".webm", ".m4v"],
  file: [".pdf", ".zip", ".docx", ".xlsx", ".pptx", ".txt", ".csv", ".md"],
};
const MAX_BYTES = 5 * 1024 ** 3; // 5 GB (admin)
const MEMBER_MAX_BYTES = 10 * 1024 ** 2; // 10 MB: los miembros solo suben su foto de perfil

/** Comprueba por los primeros bytes que una imagen es de verdad una imagen. */
function looksLikeImage(head: Buffer, ext: string): boolean {
  const hex = head.subarray(0, 12).toString("hex");
  const ascii = head.subarray(0, 12).toString("latin1");
  if (ext === ".jpg" || ext === ".jpeg") return hex.startsWith("ffd8ff");
  if (ext === ".png") return hex.startsWith("89504e470d0a1a0a");
  if (ext === ".gif") return ascii.startsWith("GIF8");
  if (ext === ".webp") return ascii.startsWith("RIFF") && ascii.slice(8, 12) === "WEBP";
  if (ext === ".avif") return ascii.slice(4, 8) === "ftyp";
  return true;
}

// Sube un archivo enviado tal cual en el cuerpo (no multipart), para poder
// subir vídeos grandes sin cargarlos en memoria. Cabecera x-filename = nombre original.
/** La petición viene de nuestra propia web (no de otra página que intente subir algo con tu sesión). */
function sameOrigin(req: NextRequest): boolean {
  const site = req.headers.get("sec-fetch-site");
  if (site && site !== "same-origin") return false;
  const origin = req.headers.get("origin");
  if (!origin) return true; // navegadores antiguos o herramientas: la cookie SameSite=Lax ya frena lo demás
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return Response.json({ error: "Origen no permitido" }, { status: 403 });
  const user = userFromToken(req.cookies.get(SESSION_COOKIE)?.value);
  if (!user) return Response.json({ error: "No autorizado" }, { status: 401 });
  const kind = req.nextUrl.searchParams.get("kind") ?? "";
  const isAdmin = user.role === "admin";
  if (!isAdmin && kind !== "public") return Response.json({ error: "No autorizado" }, { status: 403 });
  if (!allow(user, "upload")) return Response.json({ error: LIMITS.upload.message }, { status: 429 });
  const limit = isAdmin ? MAX_BYTES : MEMBER_MAX_BYTES;
  const original = decodeURIComponent(req.headers.get("x-filename") ?? "");
  const ext = path.extname(original).toLowerCase();
  if (!Object.hasOwn(ALLOWED, kind) || !ALLOWED[kind].includes(ext)) {
    return Response.json({ error: `Tipo de archivo no permitido (${ext || "sin extensión"})` }, { status: 400 });
  }
  const size = Number(req.headers.get("content-length") ?? 0);
  const tooBig = `El archivo es demasiado grande (máx. ${isAdmin ? "5 GB" : "10 MB"})`;
  if (size > limit) return Response.json({ error: tooBig }, { status: 413 });
  if (!req.body) return Response.json({ error: "Archivo vacío" }, { status: 400 });

  const dir = path.join(UPLOADS_DIR, kind);
  fs.mkdirSync(dir, { recursive: true });
  const name = `${newId()}${ext}`;
  const dest = path.join(/*turbopackIgnore: true*/ dir, name);
  // Contamos los bytes de verdad (la cabecera Content-Length puede mentir o faltar).
  let received = 0;
  let head = Buffer.alloc(0);
  const counter = new Transform({
    transform(chunk: Buffer, _enc, cb) {
      received += chunk.length;
      if (head.length < 16) head = Buffer.concat([head, chunk.subarray(0, 16)]);
      if (received > limit) return cb(new Error("too-big"));
      cb(null, chunk);
    },
  });
  try {
    await pipeline(Readable.fromWeb(req.body as import("node:stream/web").ReadableStream), counter, fs.createWriteStream(dest));
  } catch (e) {
    fs.rmSync(dest, { force: true });
    if ((e as Error).message === "too-big") return Response.json({ error: tooBig }, { status: 413 });
    return Response.json({ error: "La subida se interrumpió" }, { status: 500 });
  }
  if (received === 0 || ((kind === "image" || kind === "public") && !looksLikeImage(head, ext))) {
    fs.rmSync(dest, { force: true });
    return Response.json({ error: "El archivo no es una imagen válida" }, { status: 400 });
  }
  return Response.json({ url: `/media/${kind}/${name}`, name: original });
}
