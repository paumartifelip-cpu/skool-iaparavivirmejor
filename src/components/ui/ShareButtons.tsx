"use client";

import { useState } from "react";
import { whatsappLink } from "@/lib/community/whatsapp";

const btn = "flex items-center justify-center gap-2 rounded-full border border-line bg-white px-3 py-2.5 text-sm font-medium hover:bg-page";

export default function ShareButtons({ url, text }: { url: string; text: string }) {
  const [copied, setCopied] = useState(false);
  const u = encodeURIComponent(url);
  const t = encodeURIComponent(text);
  const links = [
    { label: "WhatsApp", href: whatsappLink(`${text} ${url}`), color: "#25D366" },
    { label: "LinkedIn", href: `https://www.linkedin.com/sharing/share-offsite/?url=${u}`, color: "#0A66C2" },
    { label: "X", href: `https://twitter.com/intent/tweet?text=${t}&url=${u}`, color: "#000" },
    { label: "Facebook", href: `https://www.facebook.com/sharer/sharer.php?u=${u}`, color: "#1877F2" },
  ];
  return (
    <div className="grid grid-cols-2 gap-2">
      {links.map((l) => (
        <a key={l.label} href={l.href} target="_blank" rel="noopener noreferrer" className={btn}>
          <span className="h-2.5 w-2.5 rounded-full" style={{ background: l.color }} />
          {l.label}
        </a>
      ))}
      <button
        className={`${btn} col-span-2`}
        onClick={async () => {
          if (navigator.share) {
            try {
              await navigator.share({ title: text, url });
              return;
            } catch {
              /* cancelado: copiamos el enlace */
            }
          }
          await navigator.clipboard.writeText(url);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        }}
      >
        {copied ? "¡Enlace copiado! ✓" : "🔗 Copiar enlace"}
      </button>
    </div>
  );
}
