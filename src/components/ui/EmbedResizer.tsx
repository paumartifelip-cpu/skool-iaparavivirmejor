"use client";

import { useEffect } from "react";

/**
 * Las publicaciones de X (Twitter) e Instagram incrustadas avisan de cuánto miden;
 * aquí se ajusta el alto de su marco para que no quede un hueco blanco ni se corten.
 */
export default function EmbedResizer() {
  useEffect(() => {
    function onMessage(e: MessageEvent) {
      if (e.origin !== "https://platform.twitter.com" && e.origin !== "https://www.instagram.com") return;
      let data: unknown = e.data;
      if (typeof data === "string") {
        try {
          data = JSON.parse(data);
        } catch {
          return;
        }
      }
      const d = data as { "twttr.embed"?: { method?: string; params?: { height?: number }[] }; type?: string; details?: { height?: number } };
      const h =
        d["twttr.embed"]?.method === "twttr.private.resize" ? d["twttr.embed"].params?.[0]?.height : d.type === "MEASURE" ? d.details?.height : undefined;
      if (!h || h < 100 || h > 3000) return;
      for (const f of document.querySelectorAll<HTMLIFrameElement>(".social-embed iframe")) {
        if (f.contentWindow === e.source) f.style.height = `${Math.ceil(h)}px`;
      }
    }
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);
  return null;
}
