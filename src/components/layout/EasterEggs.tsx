"use client";

import { store } from "@/lib/core/store";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { foundEgg } from "@/lib/core/client-actions";
import { burst, coinFly, haptic, rain, sounds } from "@/lib/core/fx";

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
    let typed = "";
    let escapes = 0;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || t.tagName === "INPUT" || t.tagName === "TEXTAREA")) return;
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      // Esc 10 veces seguidas
      escapes = k === "Escape" ? escapes + 1 : 0;
      if (escapes === 10) {
        escapes = 0;
        sounds.secret();
        rain(["🚪", "🏃", "💨"], 30, 2400);
        void egg("escapista");
      }
      // Palabras escritas con el teclado (fuera de los cuadros de texto)
      if (k.length === 1 && /[a-zñ]/.test(k)) {
        typed = (typed + k).slice(-12);
        const words: [string, string, string[]][] = [
          ["fiesta", "fiesta", ["🎉", "🎊", "🥳", "🪩"]],
          ["abracadabra", "abracadabra", ["🪄", "✨", "🐇", "🎩"]],
          ["pau", "hola-pau", ["👋", "😄", "💙"]],
        ];
        for (const [w, code, fx] of words)
          if (typed.endsWith(w)) {
            typed = "";
            sounds.secret();
            haptic([20, 40, 20]);
            rain(fx, 45, 3000);
            void egg(code);
          }
      } else if (k !== "Shift") typed = "";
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
    let coinClicks: number[] = [];
    const onClick = (e: MouseEvent) => {
      const coins = (e.target as HTMLElement | null)?.closest("[data-egg='coins']");
      if (coins) {
        const now = Date.now();
        coinClicks = [...coinClicks.filter((t) => now - t < 4000), now];
        if (coinClicks.length >= 3) e.preventDefault(); // a partir del tercero, se queda en la página contando
        if (coinClicks.length >= 10) {
          coinClicks = [];
          sounds.coins();
          coinFly(null, 0);
          void egg("contando");
        }
        return;
      }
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
        if (store.get(key)) return;
        store.set(key, "1");
        sounds.secret();
        rain(["🌠", "✨", "⭐", "💫"], 40, 4000);
        void egg("once-once");
      }
    };
    // Fechas y horas raras: cada una se da una sola vez (el servidor no la repite).
    const seen = new Set<string>();
    const once = (code: string, fx: string[]) => {
      if (seen.has(code)) return;
      seen.add(code);
      sounds.secret();
      rain(fx, 40, 3500);
      void egg(code);
    };
    const checkDates = () => {
      const d = new Date();
      const h = d.getHours();
      const m = d.getMinutes();
      if (h === 3 && m === 33) once("hora-bruja", ["🦇", "🌙", "👻"]);
      if (d.getMonth() === 11 && d.getDate() === 31 && h === 23 && m === 59) once("uvas", ["🍇", "🥂", "🎆"]);
      if (d.getDay() === 2 && d.getDate() === 13) once("martes-13", ["🐈‍⬛", "🪜", "🍀"]);
      if (d.getMonth() === 2 && d.getDate() === 14) once("dia-pi", ["🥧", "π", "🔢"]);
    };
    checkTime();
    checkDates();
    const clock = setInterval(() => {
      checkTime();
      checkDates();
    }, 20_000);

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
