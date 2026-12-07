"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { foundEgg } from "@/lib/core/client-actions";
import { burst, haptic, rain, sounds } from "@/lib/core/fx";

const KONAMI = ["ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown", "ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight", "b", "a"];

/** Descubre un huevo: efecto inmediato y, si es nuevo, la celebración del logro secreto. */
export function useEgg() {
  const router = useRouter();
  return (code: string) =>
    foundEgg(code)
      .then((r) => r.isNew && router.refresh())
      .catch(() => {});
}

/**
 * Huevos de pascua escondidos por toda la web (no se anuncian en ningún sitio):
 * - el código Konami con el teclado;
 * - pulsar 7 veces seguidas el logo de la cabecera;
 * - estar en la web a las 11:11 (de la mañana o de la noche).
 */
export default function EasterEggs() {
  const egg = useEgg();

  useEffect(() => {
    let pos = 0;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || t.tagName === "INPUT" || t.tagName === "TEXTAREA")) return;
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      pos = k === KONAMI[pos] ? pos + 1 : k === KONAMI[0] ? 1 : 0;
      if (pos === KONAMI.length) {
        pos = 0;
        sounds.secret();
        haptic([20, 40, 20, 40, 60]);
        rain(["🕹️", "👾", "⭐", "🍄", "💾", "🎮"], 60, 3200);
        void egg("konami");
      }
    };

    let clicks: number[] = [];
    const onClick = (e: MouseEvent) => {
      const logo = (e.target as HTMLElement | null)?.closest("[data-egg='logo']");
      if (!logo) return;
      const now = Date.now();
      clicks = [...clicks.filter((t) => now - t < 3000), now];
      if (clicks.length >= 3) {
        // Pista sutil a partir del tercer toque: el logo da un saltito.
        logo.animate([{ transform: "scale(1)" }, { transform: "scale(1.15) rotate(-6deg)" }, { transform: "scale(1)" }], { duration: 260 });
        sounds.pop();
      }
      if (clicks.length >= 7) {
        clicks = [];
        e.preventDefault();
        logo.animate([{ transform: "rotate(0)" }, { transform: "rotate(720deg) scale(1.3)" }, { transform: "rotate(720deg) scale(1)" }], {
          duration: 1100,
          easing: "cubic-bezier(.2,.8,.2,1)",
        });
        burst(logo, { emoji: ["✨", "🔍", "⭐"], count: 12, spread: 90, size: 9 });
        sounds.secret();
        haptic([15, 30, 15]);
        void egg("curioso");
      }
    };

    // 11:11: pide un deseo. Se comprueba cada 20 s mientras la web está abierta.
    let wished = false;
    const checkTime = () => {
      const d = new Date();
      if (!wished && d.getHours() % 12 === 11 && d.getMinutes() === 11) {
        wished = true;
        const key = `egg-1111-${d.toDateString()}-${d.getHours()}`;
        if (localStorage.getItem(key)) return;
        localStorage.setItem(key, "1");
        sounds.secret();
        rain(["🌠", "✨", "⭐", "💫"], 40, 4000);
        void egg("once-once");
      }
    };
    checkTime();
    const clock = setInterval(checkTime, 20_000);

    window.addEventListener("keydown", onKey);
    document.addEventListener("click", onClick, true);
    return () => {
      clearInterval(clock);
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("click", onClick, true);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return null;
}
