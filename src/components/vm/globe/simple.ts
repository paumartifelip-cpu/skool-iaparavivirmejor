import { project, unit, type Camera } from "./camera";
import type { Country } from "@/lib/game/world-rules";
import { css, type RGB } from "./paint";

/** Dibujo sencillo, para los pocos navegadores que no dejan usar la tarjeta gráfica: mar y países en plano. */
export function createSimple(canvas: HTMLCanvasElement, world: Country[]) {
  const g = canvas.getContext("2d")!;
  const shapes = world.map((c) => c.g.map((r) => Array.from({ length: r.length / 2 }, (_, i) => unit([r[i * 2], r[i * 2 + 1]]))));
  return (cam: Camera, colors: RGB[][], selected: number) => {
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, cam.w, cam.h);
    const sea = g.createRadialGradient(cam.cx - cam.R * 0.24, cam.cy - cam.R * 0.36, 0, cam.cx - cam.R * 0.24, cam.cy - cam.R * 0.36, cam.R * 1.5);
    sea.addColorStop(0, "#6cc4ff");
    sea.addColorStop(0.5, "#3a92ec");
    sea.addColorStop(1, "#1d5ec7");
    g.save();
    g.beginPath();
    g.arc(cam.cx, cam.cy, cam.R, 0, 7);
    g.fillStyle = sea;
    g.fill();
    g.clip();
    g.lineJoin = "round";
    shapes.forEach((rings, i) => {
      let any = false;
      g.beginPath();
      for (const r of rings) {
        const pts = r.map((p) => project(cam, p));
        if (!pts.some((p) => p[2] >= 0)) continue;
        any = true;
        pts.forEach(([x, y, z], k) => {
          if (z < 0) {
            const d = cam.R / (Math.hypot(x - cam.cx, y - cam.cy) || 1);
            x = cam.cx + (x - cam.cx) * d;
            y = cam.cy + (y - cam.cy) * d;
          }
          if (k) g.lineTo(x, y);
          else g.moveTo(x, y);
        });
        g.closePath();
      }
      if (!any) return;
      g.fillStyle = css(colors[i][0]);
      g.fill();
      g.strokeStyle = i === selected ? "#fff" : css(colors[i][3]);
      g.lineWidth = (i === selected ? 2.6 : 0.9) * cam.s;
      g.stroke();
    });
    g.restore();
  };
}
