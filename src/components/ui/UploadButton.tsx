"use client";

import { useRef, useState } from "react";

type Kind = "image" | "public" | "video" | "file";
const ACCEPT: Record<Kind, string> = {
  image: "image/*",
  public: "image/*",
  video: "video/mp4,video/quicktime,video/webm,.m4v",
  file: ".pdf,.zip,.docx,.xlsx,.pptx,.txt,.csv,.md",
};

export function uploadFile(file: File, kind: Kind, onProgress?: (pct: number) => void): Promise<string> {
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
}: {
  kind: Kind;
  label: string;
  onUploaded: (url: string, file: File) => void;
  className?: string;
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
      const url = await uploadFile(file, kind, setPct);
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
          "rounded-full border border-line bg-white px-4 py-2 text-sm font-medium hover:bg-page disabled:opacity-60"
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
