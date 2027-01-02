"use client";

import { useRef, useState } from "react";

type Kind = "image" | "public" | "video" | "file";
const ACCEPT: Record<Kind, string> = {
  image: "image/*",
  public: "image/*",
  video: "video/mp4,video/quicktime,video/webm,.m4v",
  file: ".pdf,.zip,.docx,.xlsx,.pptx,.txt,.csv,.md",
};

const MAX_SIDE = 1600;

/**
 * Antes de subir una foto, el navegador la reduce (máx. 1600 px) y la pasa a WebP: una foto del móvil de 4 MB
 * se queda en ~200 KB y la ven igual de bien todos los que entran. Los GIF (pueden ser animados) se suben tal cual.
 * Si algo falla, o el resultado no es más pequeño, se sube la original.
 */
async function shrinkImage(file: File, maxSide: number): Promise<File> {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return file;
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
    if (scale === 1 && file.size < (maxSide < MAX_SIDE ? 60 : 400) * 1024) return file;
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    const toBlob = (type: string, q: number) => new Promise<Blob | null>((r) => canvas.toBlob(r, type, q));
    let blob = await toBlob("image/webp", 0.82);
    // Safari no sabe crear WebP: entonces JPG (salvo PNG, que puede tener transparencia).
    if (blob?.type !== "image/webp") blob = file.type === "image/png" ? null : await toBlob("image/jpeg", 0.85);
    if (!blob || blob.size >= file.size) return file;
    const ext = blob.type === "image/webp" ? ".webp" : ".jpg";
    return new File([blob], file.name.replace(/\.[^.]+$/, "") + ext, { type: blob.type });
  } catch {
    return file;
  }
}

export async function uploadFile(original: File, kind: Kind, onProgress?: (pct: number) => void, maxSide = MAX_SIDE): Promise<string> {
  const file = kind === "image" || kind === "public" ? await shrinkImage(original, maxSide) : original;
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `/api/upload?kind=${kind}`);
    xhr.setRequestHeader("x-filename", encodeURIComponent(file.name));
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress?.(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => {
      try {
        const data = JSON.parse(xhr.responseText);
        if (xhr.status >= 200 && xhr.status < 300) resolve(data.url);
        else reject(new Error(data.error || "Error al subir"));
      } catch {
        reject(new Error("Error al subir"));
      }
    };
    xhr.onerror = () => reject(new Error("Error de red al subir"));
    xhr.send(file);
  });
}

export default function UploadButton({
  kind,
  label,
  onUploaded,
  className,
  maxSide,
}: {
  kind: Kind;
  label: string;
  onUploaded: (url: string, file: File) => void;
  className?: string;
  /** Lado más largo de la foto, en píxeles. Las de perfil van pequeñas: se ven muchas a la vez. */
  maxSide?: number;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [pct, setPct] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function onChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError(null);
    setPct(0);
    try {
      const url = await uploadFile(file, kind, setPct, maxSide);
      onUploaded(url, file);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setPct(null);
    }
  }

  return (
    <div className="inline-flex flex-col gap-1">
      <input ref={input} type="file" accept={ACCEPT[kind]} className="hidden" onChange={onChange} />
      <button
        type="button"
        disabled={pct !== null}
        onClick={() => input.current?.click()}
        className={
          className ??
          "rounded-full border border-line bg-white px-4 py-2 text-sm font-medium hover:bg-page disabled:opacity-60 max-sm:min-h-12"
        }
      >
        {pct !== null ? `Subiendo… ${pct}%` : label}
      </button>
      {pct !== null && (
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-line">
          <div className="h-full bg-brand transition-all" style={{ width: `${pct}%` }} />
        </div>
      )}
      {error && <span className="text-sm text-badge">{error}</span>}
    </div>
  );
}
