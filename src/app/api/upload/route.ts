import type { NextRequest } from "next/server";
import { canEnter, SESSION_COOKIE, userFromToken } from "@/lib/auth/auth";
import { newId } from "@/lib/core/db";
import { deleteFile, PLATFORM_MAX_BYTES, saveFile } from "@/lib/core/files";
import { allow, LIMITS } from "@/lib/auth/rate-limit";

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
function looksLikeImage(head: Uint8Array, ext: string): boolean {
  const first = head.subarray(0, 12);
  const hex = Array.from(first, (b) => b.toString(16).padStart(2, "0")).join("");
  const ascii = String.fromCharCode(...first);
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
  const user = await userFromToken(req.cookies.get(SESSION_COOKIE)?.value);
  if (!user || !canEnter(user)) return Response.json({ error: "Tu sesión ha caducado. Vuelve a entrar en la escuela." }, { status: 401 });
  const kind = req.nextUrl.searchParams.get("kind") ?? "";
  const isAdmin = user.role === "admin";
  if (!isAdmin && kind !== "public") return Response.json({ error: "No autorizado" }, { status: 403 });
  if (!(await allow(user, "upload"))) return Response.json({ error: LIMITS.upload.message }, { status: 429 });
  const limit = Math.min(isAdmin ? MAX_BYTES : MEMBER_MAX_BYTES, PLATFORM_MAX_BYTES);
  let original = "";
  try {
    original = decodeURIComponent(req.headers.get("x-filename") ?? "").slice(0, 200);
  } catch {
    return Response.json({ error: "Nombre de archivo no válido" }, { status: 400 });
  }
  const ext = (/\.[a-z0-9]{1,5}$/i.exec(original)?.[0] ?? "").toLowerCase();
  if (!Object.hasOwn(ALLOWED, kind) || !ALLOWED[kind].includes(ext)) {
    return Response.json({ error: `Tipo de archivo no permitido (${ext || "sin extensión"})` }, { status: 400 });
  }
  const size = Number(req.headers.get("content-length") ?? 0);
  const tooBig = `El archivo es demasiado grande (máx. ${limit >= 1024 ** 3 ? `${Math.round(limit / 1024 ** 3)} GB` : `${Math.round(limit / 1024 ** 2)} MB`})`;
  if (size > limit) return Response.json({ error: tooBig }, { status: 413 });
  if (!req.body) return Response.json({ error: "Archivo vacío" }, { status: 400 });

  const name = `${newId()}${ext}`;
  const key = `${kind}/${name}`;
  // Se cuentan los bytes de verdad (la cabecera Content-Length puede mentir o faltar).
  let saved: { size: number; head: Uint8Array };
  try {
    saved = await saveFile(key, req.body, limit, size);
  } catch (e) {
    await deleteFile(key).catch(() => {});
    const msg = (e as Error).message;
    if (msg === "too-big") return Response.json({ error: tooBig }, { status: 413 });
    if (msg === "no-length") return Response.json({ error: "Falta el tamaño del archivo" }, { status: 411 });
    return Response.json({ error: "La subida se interrumpió" }, { status: 500 });
  }
  if (saved.size === 0 || ((kind === "image" || kind === "public") && !looksLikeImage(saved.head, ext))) {
    await deleteFile(key).catch(() => {});
    return Response.json({ error: "El archivo no es una imagen válida" }, { status: 400 });
  }
  return Response.json({ url: `/media/${kind}/${name}`, name: original });
}
