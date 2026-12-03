"use client";

import { useState } from "react";

/** Un texto listo para pegar (por ejemplo, la publicación de LinkedIn) con botón de copiar. */
export default function CopyText({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="rounded-xl border border-line bg-white p-4">
      <div className="mb-2 flex items-center justify-between gap-3">
        <span className="text-sm font-bold">{label}</span>
        <button
          type="button"
          onClick={async () => {
            await navigator.clipboard.writeText(text);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          }}
          className="rounded-lg bg-[#0A66C2] px-3 py-1.5 text-sm font-bold text-white hover:brightness-110"
        >
          {copied ? "¡Copiado! ✓" : "Copiar texto"}
        </button>
      </div>
      <p className="whitespace-pre-line text-[14px] leading-relaxed text-ink-2">{text}</p>
    </div>
  );
}
