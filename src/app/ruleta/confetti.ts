const COLORS = ["#2853b0", "#f7d150", "#cf5a2a", "#5db8ea", "#ffffff"];
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Confeti con peso de verdad (sale disparado, gira en el aire y cae despacio), en un solo lienzo para que vaya fluido en el móvil.
 * «corners»: dos cañones desde las esquinas de abajo. Un punto: explosión desde ahí.
 */
export function confetti(from: "corners" | { x: number; y: number }, count = 120) {
  if (calm()) return;
  const cv = document.createElement("canvas");
  const c = cv.getContext("2d");
  if (!c) return;
  const W = innerWidth;
  const H = innerHeight;
  const dpr = Math.min(2, devicePixelRatio || 1);
  cv.width = W * dpr;
  cv.height = H * dpr;
  cv.setAttribute("aria-hidden", "true");
  cv.style.cssText = "position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:70";
  document.body.appendChild(cv);
  const power = Math.min(1.25, Math.max(0.8, H / 800));
  const bits = Array.from({ length: count }, (_, i) => {
    const left = i % 2 === 0;
    const a = from === "corners" ? (left ? -1.15 : -Math.PI + 1.15) + (Math.random() - 0.5) * 0.7 : Math.random() * Math.PI * 2;
    const v = (from === "corners" ? 750 + Math.random() * 750 : 200 + Math.random() * 650) * power;
    return {
      x: from === "corners" ? (left ? -10 : W + 10) : from.x,
      y: from === "corners" ? H * 0.92 : from.y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      w: 6 + Math.random() * 7,
      h: 8 + Math.random() * 10,
      rot: Math.random() * 6,
      vr: (Math.random() - 0.5) * 12,
      flip: Math.random() * 6,
      vf: 5 + Math.random() * 9,
      round: i % 4 === 0,
      color: COLORS[i % COLORS.length],
    };
  });
  const t0 = performance.now();
  let last = t0;
  const frame = (t: number) => {
    const dt = Math.min(0.034, (t - last) / 1000);
    last = t;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, W, H);
    c.globalAlpha = Math.max(0, Math.min(1, (3400 - (t - t0)) / 700));
    let alive = false;
    for (const b of bits) {
      const drag = Math.exp(-1.9 * dt);
      b.vx *= drag;
      b.vy = b.vy * drag + 620 * dt;
      b.x += b.vx * dt + Math.sin(b.flip) * 0.6;
      b.y += b.vy * dt;
      b.rot += b.vr * dt;
      b.flip += b.vf * dt;
      if (b.y > H + 30) continue;
      alive = true;
      const cos = Math.cos(b.rot);
      const sin = Math.sin(b.rot);
      const sy = Math.cos(b.flip);
      c.setTransform(dpr * cos, dpr * sin, -dpr * sin * sy, dpr * cos * sy, dpr * b.x, dpr * b.y);
      c.fillStyle = b.color;
      if (b.round) {
        c.beginPath();
        c.arc(0, 0, b.w / 2, 0, 7);
        c.fill();
      } else c.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
    }
    if (alive && t - t0 < 3400) requestAnimationFrame(frame);
    else cv.remove();
  };
  requestAnimationFrame(frame);
}
