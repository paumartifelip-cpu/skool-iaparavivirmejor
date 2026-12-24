"use client";

import { useEffect, useRef } from "react";

/** Copos que caen despacio delante de la escena. Un solo lienzo pequeño; se para si la pestaña no se ve. */
export default function Snow() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current;
    const c = cv?.getContext("2d");
    if (!cv || !c || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let W = 0;
    let H = 0;
    const fit = () => {
      W = cv.width = cv.clientWidth;
      H = cv.height = cv.clientHeight;
    };
    fit();
    addEventListener("resize", fit);
    const flakes = Array.from({ length: Math.min(70, Math.round(W / 12) + 22) }, () => ({ x: Math.random(), y: Math.random(), r: 0.8 + Math.random() * 2.4, s: Math.random() * 6.3 }));
    let raf = 0;
    let last = performance.now();
    const frame = (t: number) => {
      const dt = Math.min(0.05, (t - last) / 1000);
      last = t;
      c.clearRect(0, 0, W, H);
      c.fillStyle = "#fff";
      for (const f of flakes) {
        f.y += (dt * (14 + f.r * 16)) / H;
        f.s += dt;
        if (f.y > 1.02) Object.assign(f, { y: -0.02, x: Math.random() });
        c.globalAlpha = 0.25 + f.r * 0.2;
        c.beginPath();
        c.arc(f.x * W + Math.sin(f.s) * 14, f.y * H, f.r, 0, 7);
        c.fill();
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      removeEventListener("resize", fit);
    };
  }, []);
  return <canvas ref={ref} aria-hidden className="pointer-events-none absolute inset-0 h-full w-full" />;
}
