import "server-only";

/**
 * Archivos subidos (fotos de perfil, portadas, documentos…).
 * - En Cloudflare: el almacén R2 (enlace UPLOADS en wrangler.jsonc).
 * - En tu ordenador: la carpeta storage/uploads.
 * Las claves son como «image/abc123.jpg» (sin barras al principio ni «..»).
 */

type Range = { offset: number; length: number };
export type StoredFile = { body: ReadableStream<Uint8Array>; size: number };

const onWorkers = typeof navigator !== "undefined" && navigator.userAgent === "Cloudflare-Workers";

/** En Cloudflare cada petición entra entera en el Worker: los archivos muy grandes (vídeos) van mejor en YouTube o Vimeo. */
export const PLATFORM_MAX_BYTES = onWorkers ? 90 * 1024 ** 2 : Infinity;

type R2Like = {
  put(key: string, body: ReadableStream | ArrayBuffer | Uint8Array, opts?: unknown): Promise<unknown>;
  get(key: string, opts?: { range?: Range }): Promise<{ body: ReadableStream<Uint8Array>; size: number } | null>;
  head(key: string): Promise<{ size: number } | null>;
  delete(key: string): Promise<void>;
};

async function bucket(): Promise<R2Like> {
  const { getCloudflareContext } = await import("@opennextjs/cloudflare");
  const b = (getCloudflareContext().env as unknown as { UPLOADS?: R2Like }).UPLOADS;
  if (!b) throw new Error("Falta el almacén R2 «UPLOADS» en Cloudflare.");
  return b;
}

export function safeKey(parts: string[]): string | null {
  if (!parts.length || parts.some((p) => !p || p === "." || p === ".." || /[\\/\0]/.test(p))) return null;
  return parts.join("/");
}

async function localPath(key: string) {
  const path = await import("node:path");
  const dir = path.join(/*turbopackIgnore: true*/ process.cwd(), "storage", "uploads");
  const file = path.resolve(dir, key);
  if (!file.startsWith(dir + path.sep)) throw new Error("Ruta no válida");
  return file;
}

/** Guarda un archivo. Devuelve los bytes guardados y los primeros 16 (para comprobar que una imagen lo es). */
export async function saveFile(key: string, body: ReadableStream<Uint8Array>, limit: number, declaredSize: number) {
  let received = 0;
  let head = new Uint8Array(0);
  const counter = new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, ctrl) {
      received += chunk.length;
      if (head.length < 16) {
        const h = new Uint8Array(Math.min(16, head.length + chunk.length));
        h.set(head);
        h.set(chunk.subarray(0, h.length - head.length), head.length);
        head = h;
      }
      if (received > limit) ctrl.error(new Error("too-big"));
      else ctrl.enqueue(chunk);
    },
  });
  const counted = body.pipeThrough(counter);

  if (onWorkers) {
    // R2 necesita saber el tamaño de antemano
    if (!declaredSize) throw new Error("no-length");
    const FLS = (globalThis as unknown as { FixedLengthStream: new (n: number) => TransformStream<Uint8Array, Uint8Array> }).FixedLengthStream;
    await (await bucket()).put(key, counted.pipeThrough(new FLS(declaredSize)));
  } else {
    const fs = await import("node:fs");
    const { Writable } = await import("node:stream");
    const file = await localPath(key);
    fs.mkdirSync((await import("node:path")).dirname(file), { recursive: true });
    try {
      await counted.pipeTo(Writable.toWeb(fs.createWriteStream(file)) as WritableStream<Uint8Array>);
    } catch (e) {
      fs.rmSync(file, { force: true });
      throw e;
    }
  }
  return { size: received, head };
}

export async function deleteFile(key: string) {
  if (onWorkers) return (await bucket()).delete(key);
  const fs = await import("node:fs");
  fs.rmSync(await localPath(key), { force: true });
}

export async function fileSize(key: string): Promise<number | null> {
  if (onWorkers) return (await (await bucket()).head(key))?.size ?? null;
  const fs = await import("node:fs");
  try {
    const s = fs.statSync(await localPath(key));
    return s.isFile() ? s.size : null;
  } catch {
    return null;
  }
}

/** Lee un archivo entero o un trozo (para poder adelantar vídeos). */
export async function readFile(key: string, range?: Range): Promise<StoredFile | null> {
  if (onWorkers) {
    const o = await (await bucket()).get(key, range ? { range } : undefined);
    return o ? { body: o.body, size: o.size } : null;
  }
  const fs = await import("node:fs");
  const { Readable } = await import("node:stream");
  const file = await localPath(key);
  let size: number;
  try {
    const s = fs.statSync(file);
    if (!s.isFile()) return null;
    size = s.size;
  } catch {
    return null;
  }
  const stream = fs.createReadStream(file, range ? { start: range.offset, end: range.offset + range.length - 1 } : undefined);
  return { body: Readable.toWeb(stream) as ReadableStream<Uint8Array>, size };
}

/** Lee un archivo entero en memoria (imágenes pequeñas para las tarjetas de compartir). */
export async function readBytes(key: string): Promise<Uint8Array | null> {
  const f = await readFile(key);
  if (!f) return null;
  return new Uint8Array(await new Response(f.body).arrayBuffer());
}

/** Lee algo de la carpeta public (p. ej. /seed/…): en Cloudflare viene de los archivos estáticos. */
export async function readPublic(src: string): Promise<Uint8Array | null> {
  if (!src.startsWith("/") || src.includes("..")) return null;
  if (onWorkers) {
    const { getCloudflareContext } = await import("@opennextjs/cloudflare");
    const assets = (getCloudflareContext().env as unknown as { ASSETS?: { fetch(u: string): Promise<Response> } }).ASSETS;
    if (!assets) return null;
    const r = await assets.fetch(new URL(src, "https://assets.local").toString());
    return r.ok ? new Uint8Array(await r.arrayBuffer()) : null;
  }
  const fs = await import("node:fs/promises");
  const path = await import("node:path");
  const root = path.join(/*turbopackIgnore: true*/ process.cwd(), "public");
  const file = path.resolve(root, "." + src);
  if (!file.startsWith(root + path.sep)) return null;
  try {
    return new Uint8Array(await fs.readFile(file));
  } catch {
    return null;
  }
}
