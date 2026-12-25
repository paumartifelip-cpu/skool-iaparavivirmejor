"use client";

import { COIN_SVG } from "@/lib/rewards/coin-svg";
import { emojiBola } from "@/lib/core/emoji-bola";
import { store } from "@/lib/core/store";

/**
 * Pequeños efectos «satisfactorios»: partículas que salen del botón, sonidos cortos sintetizados
 * (sin archivos) y una vibración suave en el móvil. Respetan «reducir movimiento» y se pueden silenciar
 * (localStorage "fx-sound" = "off").
 */

const reduced = () => typeof window !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
export const soundOn = () => typeof window !== "undefined" && store.get("fx-sound") !== "off";
export function setSound(on: boolean) {
  store.set("fx-sound", on ? "on" : "off");
}

// ---------- Vibración ----------
export function haptic(pattern: number | number[] = 12) {
  if (typeof navigator !== "undefined" && "vibrate" in navigator) {
    // Sin un toque antes, Chrome no vibra y deja un error en la consola (las celebraciones al abrir la página)
    const act = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation;
    if (act && !act.hasBeenActive) return;
    try {
      navigator.vibrate(pattern);
    } catch {
      /* algunos navegadores lo bloquean */
    }
  }
}

// ---------- Sonido ----------
let ctx: AudioContext | null = null;
function audio(): AudioContext | null {
  if (typeof window === "undefined" || !soundOn()) return null;
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  ctx ??= new AC();
  if (ctx.state === "suspended") ctx.resume().catch(() => {});
  return ctx;
}

/** Una nota corta y suave (seno con caída rápida). */
function note(freq: number, at = 0, dur = 0.18, gain = 0.06, type: OscillatorType = "sine") {
  const a = audio();
  if (!a) return;
  const t = a.currentTime + at;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

/** Un tono que se desliza de una frecuencia a otra (subidas, caídas, golpes). */
function sweep(from: number, to: number, at: number, dur: number, gain: number, type: OscillatorType = "sine", peakAt = 0.85) {
  const a = audio();
  if (!a) return;
  const t = a.currentTime + at;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(from, t);
  o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + dur * peakAt);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

let noiseBuf: AudioBuffer | null = null;
/** Ruido filtrado: redobles, «fiuuu» de giro y el golpe final. */
function hiss(at: number, dur: number, gain: number, filter: BiquadFilterType, from: number, to = from, peakAt = 0.5) {
  const a = audio();
  if (!a) return;
  if (!noiseBuf) {
    noiseBuf = a.createBuffer(1, a.sampleRate * 2, a.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const t = a.currentTime + at;
  const s = a.createBufferSource();
  s.buffer = noiseBuf;
  const f = a.createBiquadFilter();
  f.type = filter;
  f.Q.value = 1.2;
  f.frequency.setValueAtTime(from, t);
  f.frequency.exponentialRampToValueAtTime(to, t + dur);
  const g = a.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + Math.max(0.005, dur * peakAt));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(a.destination);
  s.start(t);
  s.stop(t + dur + 0.02);
}

export const sounds = {
  /** Latido grave: «pum-pum». */
  heartbeat: () => {
    sweep(90, 45, 0, 0.16, 0.16, "sine", 0.1);
    sweep(80, 40, 0.18, 0.18, 0.12, "sine", 0.1);
  },
  /** Redoble que se acelera durante `dur` segundos. */
  drumroll: (dur: number) => {
    let t = 0;
    while (t < dur) {
      const p = t / dur;
      hiss(t, 0.06, 0.03 + p * 0.07, "bandpass", 700 + p * 500);
      t += 0.11 - p * 0.075;
    }
  },
  /** Subida de tensión: un tono que sube y un siseo que se abre. */
  riser: (dur: number) => {
    sweep(110, 880, 0, dur, 0.035, "sawtooth", 0.97);
    sweep(220, 1760, 0, dur, 0.02, "triangle", 0.97);
    hiss(0, dur, 0.05, "highpass", 400, 7000, 0.97);
  },
  /** El cromo girando: un «fiuuu» por vuelta, cada vez más lento. */
  spin: (turns: number, dur: number) => {
    for (let i = 0; i < turns; i++) {
      const at = dur * (1 - Math.sqrt(1 - i / turns));
      hiss(at, 0.28, 0.09 - i * 0.01, "bandpass", 500, 2600, 0.45);
    }
  },
  /** Golpe al aparecer el cromo. */
  impact: () => {
    sweep(160, 38, 0, 0.6, 0.22, "sine", 0.03);
    hiss(0, 0.45, 0.12, "lowpass", 2400, 200, 0.02);
  },
  /** Destellos agudos (plata y oro). */
  shimmer: () => {
    for (let i = 0; i < 14; i++) note(2000 + Math.random() * 2600, i * 0.055, 0.25, 0.022);
  },
  /** Fanfarria grande para los cromos de oro. */
  legendary: () => {
    [523, 659, 784, 1047].forEach((f, i) => note(f, i * 0.1, 0.4, 0.055, "triangle"));
    [784, 988, 1175, 1568].forEach((f) => note(f, 0.5, 1.1, 0.035, "triangle"));
    [1319, 1568, 1976, 2093, 2637].forEach((f, i) => note(f, 0.7 + i * 0.07, 0.18, 0.03, "square"));
  },
  /** «Tic» muy suave al pasar por algo que se puede elegir (estilo consola). */
  tick: () => note(1760, 0, 0.05, 0.018),
  /** «Clac» al pulsar: dos notas cortas que suben. */
  select: () => {
    note(988, 0, 0.07, 0.04, "triangle");
    note(1480, 0.045, 0.11, 0.035, "triangle");
  },
  /** «Pop» al dar me gusta. */
  pop: () => {
    note(880, 0, 0.09, 0.05);
    note(1320, 0.03, 0.1, 0.035);
  },
  /** Campanita al completar algo. */
  done: () => {
    note(784, 0, 0.16, 0.05);
    note(1175, 0.07, 0.24, 0.045);
  },
  /** Acierto en un test. */
  correct: () => {
    note(660, 0, 0.12, 0.05);
    note(990, 0.08, 0.2, 0.05);
  },
  /** Fallo: un «tuc» grave y amable. */
  wrong: () => note(196, 0, 0.16, 0.05, "triangle"),
  /** Fanfarria corta para logros, niveles y cursos terminados. */
  fanfare: () => [523, 659, 784, 1047].forEach((f, i) => note(f, i * 0.09, 0.35, 0.05, "triangle")),
  /** Monedas para la lección dorada. */
  coins: () => [1319, 1568, 1976, 1568, 2093].forEach((f, i) => note(f, i * 0.06, 0.12, 0.035, "square")),
  /** Cascabeles de trineo: un golpe por sacudida (el árbol de regalos). */
  bells: (loud = 1) => {
    for (let i = 0; i < 3; i++) {
      hiss(i * 0.05, 0.1, 0.05 * loud, "highpass", 6200);
      note(3000 + Math.random() * 900, i * 0.05, 0.16, 0.014 * loud);
    }
  },
  /** Un teléfono que suena una vez. */
  ring: () => {
    for (let i = 0; i < 12; i++) note(i % 2 ? 1175 : 1397, i * 0.055, 0.07, 0.04, "triangle");
  },
  /** Las bolas chocando dentro del bombo, cada vez más deprisa hasta el final. */
  rattle: (dur: number) => {
    let t = 0;
    while (t < dur) {
      const p = t / dur;
      note(1300 + Math.random() * 1500, t, 0.045, 0.018 + p * 0.02, "triangle");
      hiss(t, 0.035, 0.03 + p * 0.03, "bandpass", 2400 + Math.random() * 1400);
      t += (0.15 - p * 0.09) * (0.6 + Math.random() * 0.8);
    }
  },
  /** El público que estalla a gritar y aplaudir. */
  cheer: (dur = 3) => {
    hiss(0, dur, 0.11, "bandpass", 900, 1500, 0.12);
    hiss(0.05, dur * 0.9, 0.06, "bandpass", 2300, 1700, 0.2);
    for (let i = 0; i < 26; i++) hiss(0.1 + Math.random() * dur * 0.8, 0.04, 0.05, "bandpass", 1500 + Math.random() * 1500, undefined, 0.1);
    for (let i = 0; i < 4; i++) sweep(900 + i * 130, 2100 + i * 110, 0.2 + i * 0.35, 0.3, 0.018, "sine", 0.6);
  },
  /** Una campanada de reloj de plaza. */
  campana: () => {
    [[262, 0.09, 1.6], [524, 0.05, 1.2], [629, 0.035, 0.9], [786, 0.03, 0.8], [1310, 0.015, 0.4]].forEach(([f, g, d]) => note(f, 0, d, g));
    hiss(0, 0.05, 0.05, "bandpass", 2600, 1800, 0.05);
  },
  /** Un cohete que estalla: golpe grave y chisporroteo. */
  firework: () => {
    sweep(130, 36, 0, 0.45, 0.13, "sine", 0.03);
    hiss(0, 0.5, 0.09, "lowpass", 1800, 220, 0.03);
    for (let i = 0; i < 9; i++) hiss(0.2 + Math.random() * 0.7, 0.03, 0.03, "highpass", 4200, undefined, 0.1);
  },
  /** «¡El Gooordo!», cantado: dos notas largas a tres voces. */
  gordo: () => {
    [1, 1.26, 1.5].forEach((v, i) => {
      note(392 * v, 0, 0.3, 0.05 - i * 0.012, "triangle");
      note(523 * v, 0.26, 1.15, 0.06 - i * 0.012, "triangle");
      note(440 * v, 1.25, 0.8, 0.055 - i * 0.012, "triangle");
    });
  },
  /** Algo blandito que cae al suelo. */
  thud: () => {
    sweep(150, 52, 0, 0.18, 0.12, "sine", 0.05);
    hiss(0, 0.12, 0.03, "lowpass", 900, 200, 0.05);
  },
  /** Arpegio misterioso para los secretos. */
  secret: () => [392, 494, 587, 740, 988].forEach((f, i) => note(f, i * 0.11, 0.5, 0.04)),
};

// ---------- Partículas ----------
type BurstOpts = { colors?: string[]; count?: number; emoji?: string[]; spread?: number; size?: number };

const CONFETI = ["#0071e3", "#34c759", "#ff9f0a", "#ff375f", "#bf5af2", "#ffd60a"];
/**
 * Pinta una partícula: «coin» = moneda de oro dibujada; un emoji con icono de la escuela (🔥, ⭐, 🎁…)
 * sale con ese icono; cualquier otro emoji se cambia por un trocito de confeti (no se pintan emojis).
 */
function particle(el: HTMLElement, e: string, size: number, i: number) {
  if (e === "coin") {
    el.innerHTML = COIN_SVG;
    el.style.width = el.style.height = `${size}px`;
    return;
  }
  const bola = emojiBola(e);
  if (bola) {
    const img = document.createElement("img");
    img.src = `/iconos/${bola}%402x.webp`;
    img.alt = "";
    img.draggable = false;
    img.style.cssText = `width:${size}px;height:${size}px;display:block;object-fit:contain`;
    el.appendChild(img);
    return;
  }
  const w = Math.max(6, size * 0.32);
  el.style.width = `${w}px`;
  el.style.height = `${w * (i % 2 ? 1 : 1.7)}px`;
  el.style.borderRadius = i % 3 ? "2px" : "999px";
  el.style.background = CONFETI[i % CONFETI.length];
}

/** Lanza partículas desde un punto (o desde el centro de un elemento). */
export function burst(from: { x: number; y: number } | Element, opts: BurstOpts = {}) {
  if (typeof document === "undefined" || reduced()) return;
  const p = from instanceof Element ? center(from) : from;
  const { colors = ["#0071e3", "#34c759", "#ff9f0a", "#ff375f", "#bf5af2"], count = 14, emoji, spread = 70, size = 7 } = opts;
  const layer = document.createElement("div");
  layer.style.cssText = "position:fixed;inset:0;pointer-events:none;z-index:9999;overflow:hidden";
  document.body.appendChild(layer);
  for (let i = 0; i < count; i++) {
    const el = document.createElement("span");
    const angle = (Math.PI * 2 * i) / count + Math.random() * 0.5;
    const dist = spread * (0.6 + Math.random() * 0.7);
    const dx = Math.cos(angle) * dist;
    const dy = Math.sin(angle) * dist - spread * 0.25;
    if (emoji) {
      const e = emoji[i % emoji.length];
      el.style.cssText = `position:absolute;left:${p.x}px;top:${p.y}px;font-size:${size * 2.4}px;line-height:1;translate:-50% -50%`;
      particle(el, e, size * 2.4, i);
    } else {
      const round = Math.random() > 0.5;
      el.style.cssText = `position:absolute;left:${p.x}px;top:${p.y}px;width:${size}px;height:${round ? size : size * 1.6}px;border-radius:${round ? "999px" : "2px"};background:${colors[i % colors.length]};translate:-50% -50%`;
    }
    layer.appendChild(el);
    el.animate(
      [
        { transform: "translate(0,0) scale(1) rotate(0deg)", opacity: 1 },
        { transform: `translate(${dx}px,${dy}px) scale(${emoji ? 1.1 : 0.9}) rotate(${Math.random() * 360}deg)`, opacity: 1, offset: 0.7 },
        { transform: `translate(${dx * 1.1}px,${dy + 30}px) scale(0.4)`, opacity: 0 },
      ],
      { duration: 700 + Math.random() * 300, easing: "cubic-bezier(.15,.7,.3,1)", fill: "forwards" }
    );
  }
  setTimeout(() => layer.remove(), 1200);
}

/**
 * Lluvia de algo (emojis, confeti…) por toda la pantalla.
 * Las monedas ya no caen nunca (a Pau no le gustaba): se quitan de la lista; para premiar con monedas, `coinFly`.
 */
export function rain(list: string[], count = 40, duration = 2600) {
  if (typeof document === "undefined" || reduced()) return;
  const emoji = list.filter((e) => e !== "coin");
  if (!emoji.length) return;
  const layer = document.createElement("div");
  layer.style.cssText = "position:fixed;inset:0;pointer-events:none;z-index:9999;overflow:hidden";
  document.body.appendChild(layer);
  for (let i = 0; i < count; i++) {
    const el = document.createElement("span");
    const e = emoji[i % emoji.length];
    const left = Math.random() * 100;
    const size = 18 + Math.random() * 22;
    el.style.cssText = `position:absolute;top:-60px;left:${left}vw;font-size:${size}px;line-height:1`;
    particle(el, e, size, i);
    layer.appendChild(el);
    el.animate(
      [
        { transform: "translateY(0) rotate(0deg)", opacity: 1 },
        { transform: `translateY(${innerHeight + 120}px) rotate(${(Math.random() - 0.5) * 720}deg)`, opacity: 0.9 },
      ],
      { duration: duration * (0.6 + Math.random() * 0.6), delay: Math.random() * 900, easing: "cubic-bezier(.3,.1,.6,1)", fill: "forwards" }
    );
  }
  setTimeout(() => layer.remove(), duration * 1.3 + 1000);
}

// ---------- Monedas que vuelan al contador ----------

/** El contador de monedas que se ve ahora (la cápsula del juego; en el móvil y en el ordenador hay una cada uno). */
function coinTarget(): HTMLElement | null {
  for (const el of document.querySelectorAll<HTMLElement>("[data-coin-target]")) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth) return el;
  }
  return null;
}

/** El número del contador sube poco a poco hasta lo ganado (sin romper lo que pinta React: solo cambia el texto). */
function countUp(target: HTMLElement, amount: number, ms = 700) {
  const span = target.querySelector<HTMLElement>("[data-coin-count]");
  const node = span?.firstChild;
  if (!node || node.nodeType !== Node.TEXT_NODE) return;
  // Cifra en corto («191 mil», en la barra del móvil): no se cuenta de uno en uno
  if (/[a-z]/i.test(node.nodeValue ?? "")) return;
  const from = Number((node.nodeValue ?? "").replace(/\D/g, "")) || 0;
  const to = from + amount;
  const t0 = performance.now();
  const step = (t: number) => {
    const p = Math.min(1, (t - t0) / ms);
    node.nodeValue = Math.round(from + (to - from) * (1 - (1 - p) ** 3)).toLocaleString("es-ES");
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/** «+N» que sube y se apaga junto a un punto. */
function plusLabel(layer: HTMLElement, x: number, y: number, amount: number, delay: number, big = false) {
  if (amount <= 0) return;
  const el = document.createElement("span");
  el.textContent = `+${amount.toLocaleString("es-ES")}`;
  el.style.cssText =
    `position:absolute;left:${x}px;top:${y}px;translate:-50% -50%;white-space:nowrap;font-weight:800;font-variant-numeric:tabular-nums;` +
    `font-size:${big ? 30 : 19}px;letter-spacing:-.01em;color:#fff;padding:${big ? "6px 16px" : "3px 10px"};border-radius:999px;` +
    "background:#1a1204;box-shadow:0 0 0 1.5px #ffcd2e,0 8px 24px rgba(0,0,0,.35);opacity:0";
  layer.appendChild(el);
  el.animate(
    [
      { transform: "translateY(8px) scale(.7)", opacity: 0 },
      { transform: "translateY(0) scale(1.06)", opacity: 1, offset: 0.18 },
      { transform: "translateY(-4px) scale(1)", opacity: 1, offset: 0.7 },
      { transform: "translateY(-18px) scale(.96)", opacity: 0 },
    ],
    { duration: 1500, delay, easing: "cubic-bezier(.2,.8,.3,1)", fill: "forwards" },
  );
}

/**
 * Premio en monedas, limpio: unas pocas monedas salen del sitio del premio y vuelan en curva hasta el contador
 * de la cápsula, que late y sube su número. Sin cápsula a la vista: una sola moneda grande que aparece con un brillo.
 * Con «reducir movimiento», solo el «+N» y el número nuevo.
 */
export function coinFly(from: { x: number; y: number } | Element | null | undefined, amount = 0) {
  if (typeof document === "undefined") return;
  const target = coinTarget();
  const o = from instanceof Element ? center(from) : from ?? { x: innerWidth / 2, y: innerHeight * 0.5 };
  const layer = document.createElement("div");
  layer.style.cssText = "position:fixed;inset:0;pointer-events:none;z-index:9999;overflow:hidden";
  document.body.appendChild(layer);
  const end = (ms: number) => setTimeout(() => layer.remove(), ms);

  if (reduced()) {
    const t = target ? center(target) : o;
    plusLabel(layer, t.x, t.y + (target ? 34 : 0), amount, 0, !target);
    if (target && amount > 0) countUp(target, amount, 1);
    end(1700);
    return;
  }

  if (!target) {
    // Una moneda grande con un halo dorado que se abre, gira una vez y se va
    const glow = document.createElement("span");
    glow.style.cssText = `position:absolute;left:${o.x}px;top:${o.y}px;width:220px;height:220px;translate:-50% -50%;border-radius:999px;background:radial-gradient(circle,rgba(255,214,80,.55),rgba(255,190,40,.18) 45%,transparent 70%)`;
    layer.appendChild(glow);
    glow.animate(
      [{ transform: "scale(.2)", opacity: 0 }, { transform: "scale(1)", opacity: 1, offset: 0.3 }, { transform: "scale(1.25)", opacity: 0 }],
      { duration: 1300, easing: "cubic-bezier(.2,.8,.3,1)", fill: "forwards" },
    );
    const coin = document.createElement("span");
    coin.innerHTML = COIN_SVG;
    coin.style.cssText = `position:absolute;left:${o.x}px;top:${o.y}px;width:84px;height:84px;translate:-50% -50%;filter:drop-shadow(0 10px 18px rgba(120,70,0,.45))`;
    layer.appendChild(coin);
    coin.animate(
      [
        { transform: "scale(.2) rotateY(0deg)", opacity: 0 },
        { transform: "scale(1.12) rotateY(300deg)", opacity: 1, offset: 0.32 },
        { transform: "scale(1) rotateY(360deg)", opacity: 1, offset: 0.45 },
        { transform: "scale(1) rotateY(360deg) translateY(-6px)", opacity: 1, offset: 0.8 },
        { transform: "scale(.85) rotateY(360deg) translateY(-26px)", opacity: 0 },
      ],
      { duration: 1500, easing: "cubic-bezier(.2,.8,.3,1)", fill: "forwards" },
    );
    plusLabel(layer, o.x, o.y + 70, amount, 280, true);
    end(1900);
    return;
  }

  const t = center(target);
  const icon = target.querySelector("img,svg") ?? target;
  const ti = center(icon);
  const n = amount <= 0 ? 6 : Math.max(4, Math.min(8, Math.round(Math.sqrt(amount))));
  const size = 30;
  const FLY = 820;
  const GAP = 70;
  for (let i = 0; i < n; i++) {
    const el = document.createElement("span");
    el.innerHTML = COIN_SVG;
    el.style.cssText = `position:absolute;left:${o.x - size / 2}px;top:${o.y - size / 2}px;width:${size}px;height:${size}px;filter:drop-shadow(0 4px 8px rgba(120,70,0,.35));opacity:0`;
    layer.appendChild(el);
    // Primero se abren un poco alrededor del premio; luego, curva (Bézier) hasta el icono de la moneda
    const ang = (Math.PI * 2 * i) / n - Math.PI / 2;
    const sx = Math.cos(ang) * 46;
    const sy = Math.sin(ang) * 34;
    const ex = ti.x - o.x;
    const ey = ti.y - o.y;
    const cx = sx + (ex - sx) * 0.2 + (i % 2 ? 60 : -60);
    const cy = Math.min(sy, ey) - 90;
    const frames: Keyframe[] = [
      { transform: "translate(0,0) scale(.3)", opacity: 0, offset: 0 },
      { transform: `translate(${sx}px,${sy}px) scale(1.1)`, opacity: 1, offset: 0.22, easing: "cubic-bezier(.5,0,.5,1)" },
    ];
    for (let k = 1; k <= 8; k++) {
      const u = k / 8;
      const x = (1 - u) ** 2 * sx + 2 * (1 - u) * u * cx + u * u * ex;
      const y = (1 - u) ** 2 * sy + 2 * (1 - u) * u * cy + u * u * ey;
      frames.push({ transform: `translate(${x}px,${y}px) scale(${1.1 - 0.5 * u})`, opacity: k === 8 ? 0.9 : 1, offset: 0.22 + 0.78 * u });
    }
    el.animate(frames, { duration: FLY + 300, delay: i * GAP, easing: "cubic-bezier(.45,0,.75,1)", fill: "forwards" });
  }
  // Cuando llega la primera, el contador late con un brillo y el número sube
  const arrive = FLY + 300;
  setTimeout(() => {
    target.animate(
      [
        { transform: "scale(1)", filter: "brightness(1)" },
        { transform: "scale(1.16)", filter: "brightness(1.35) drop-shadow(0 0 10px rgba(255,205,46,.9))", offset: 0.35 },
        { transform: "scale(1)", filter: "brightness(1)" },
      ],
      { duration: 320 + n * GAP, easing: "ease-out" },
    );
    if (amount > 0) countUp(target, amount, 300 + n * GAP);
  }, arrive);
  plusLabel(layer, t.x, t.y + 36, amount, arrive);
  end(arrive + n * GAP + 1700);
}

/** Fuegos artificiales: varias explosiones en sitios al azar. */
export function fireworks(times = 5) {
  if (typeof window === "undefined" || reduced()) return;
  for (let i = 0; i < times; i++) {
    setTimeout(() => {
      burst({ x: innerWidth * (0.15 + Math.random() * 0.7), y: innerHeight * (0.15 + Math.random() * 0.4) }, { count: 26, spread: 130, size: 6 });
    }, i * 280);
  }
}

function center(el: Element) {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

/** Un grito en grande en mitad de la pantalla («¡GOOOOOL!», «¡Olé!»…). */
export function shout(text: string) {
  if (typeof document === "undefined" || reduced()) return;
  const el = document.createElement("div");
  el.textContent = text;
  el.style.cssText =
    "position:fixed;left:50%;top:42%;z-index:10000;pointer-events:none;white-space:nowrap;font-weight:900;letter-spacing:-.03em;" +
    "font-size:clamp(34px,9vw,96px);color:#fff;-webkit-text-stroke:2px rgba(0,0,0,.25);" +
    "text-shadow:0 6px 0 #ff2d95,0 12px 30px rgba(0,0,0,.45)";
  document.body.appendChild(el);
  el.animate(
    [
      { transform: "translate(-50%,-50%) scale(.2) rotate(-8deg)", opacity: 0 },
      { transform: "translate(-50%,-50%) scale(1.15) rotate(3deg)", opacity: 1, offset: 0.18 },
      { transform: "translate(-50%,-50%) scale(1) rotate(-2deg)", opacity: 1, offset: 0.3 },
      { transform: "translate(-50%,-50%) scale(1.04) rotate(1deg)", opacity: 1, offset: 0.8 },
      { transform: "translate(-50%,-70%) scale(.9)", opacity: 0 },
    ],
    { duration: 2200, easing: "cubic-bezier(.2,.8,.3,1)", fill: "forwards" }
  );
  setTimeout(() => el.remove(), 2400);
}

/** La celebración que lleva puesta (tienda) al completar una lección. */
export function celebrate(c: { rain: string[]; shout?: string } | null | undefined) {
  if (!c) return;
  rain(c.rain, 46, 2800);
  if (c.shout) shout(c.shout);
}
