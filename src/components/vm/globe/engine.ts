import { BASE_R, camera, clampView, MAX_Z, project, unit, unproject, type Camera, type View } from "./camera";
import { createGL, type Painter } from "./gl";
import { inside, loadMesh, type Level, type Mesh } from "./mesh";
import { drawOverlay, type Mark } from "./overlay";
import { paint, rgb, type RGB } from "./paint";
import { createSimple } from "./simple";
import type { Country } from "@/lib/game/world-rules";
import { TEAMS, type TeamId } from "@/lib/game/vm-rules";

type State = { owner: TeamId | null; progress: number };
type Finger = { x: number; y: number };
/** A partir de estos zooms se usan los mapas con más detalle (se descargan la primera vez que hacen falta). */
const MD_Z = 1.8;
const HD_Z = 4.5;

/**
 * Mueve y pinta el globo sin pasar por React: los dedos solo apuntan adónde mirar y, una vez por imagen de la
 * pantalla, se dibuja lo último. Si nada cambia, no se dibuja (no gasta batería).
 */
export class Globe {
  private v: View;
  private painter: Painter | null = null;
  private simple: ReturnType<typeof createSimple> | null = null;
  private g: CanvasRenderingContext2D;
  private marks: Mark[];
  private colors: RGB[][];
  private meshes = new Map<Level, Mesh>();
  private w = 0;
  private h = 0;
  private k = 1; // puntos de lienzo por punto de pantalla
  private quality = 2;
  private raf = 0;
  private last = 0;
  private times: number[] = [];
  private before = 0; // ritmo antes de bajar la nitidez
  private settled = false;
  private dirty = true;
  private seen = true;
  private dead = false;
  private fly: { from: View; to: View; t0: number; ms: number } | null;
  private vel = { lam: 0, phi: 0 };
  private trail: { t: number; lam: number; phi: number }[] = [];
  private idle = 0;
  private fingers = new Map<number, Finger>();
  private moved = false;
  private start: Finger = { x: 0, y: 0 };
  private spread = 0;
  private up = 0;
  private upTo = 0;
  private selected = -1;
  private selectedAt = 0;
  private hover = -1;
  private team: TeamId | null = null;
  private progress = new Set<number>();
  private still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  private off: (() => void)[] = [];

  constructor(
    private box: HTMLElement,
    private canvas: HTMLCanvasElement,
    private top: HTMLCanvasElement,
    private world: Country[],
    home: readonly number[],
    private onPick: (id: string) => void,
  ) {
    const phi = Math.max(-40, Math.min(45, home[1]));
    // Entrada: empieza pequeño y girado, y vuela hasta la casa de tu equipo
    this.v = { lam: home[0] - 110, phi: phi - 20, z: 0.62 };
    this.fly = { from: this.v, to: { lam: home[0], phi, z: 1 }, t0: -1, ms: 1900 };
    this.g = top.getContext("2d")!;
    this.marks = world.map((c, i) => ({ i, p: unit(c.ll), name: c.name, tier: c.t, dot: !c.g.length, owner: null, progress: false }));
    this.colors = world.map(() => paint(null, false));
    this.painter = createGL(canvas);
    if (!this.painter) this.simple = createSimple(canvas, world);
    this.need("sd");

    const on = <T extends Event>(el: EventTarget, type: string, fn: (e: T) => void, opt?: AddEventListenerOptions) => {
      el.addEventListener(type, fn as EventListener, opt);
      this.off.push(() => el.removeEventListener(type, fn as EventListener, opt));
    };
    on<PointerEvent>(box, "pointerdown", (e) => this.down(e));
    on<PointerEvent>(box, "pointermove", (e) => this.move(e));
    on<PointerEvent>(box, "pointerup", (e) => this.lift(e, true));
    on<PointerEvent>(box, "pointercancel", (e) => this.lift(e, false));
    on(box, "pointerleave", () => this.setHover(-1));
    on<WheelEvent>(
      box,
      "wheel",
      (e) => {
        if (!e.ctrlKey && !e.metaKey) return;
        e.preventDefault();
        this.fly = null;
        this.look({ ...this.v, z: this.v.z * Math.exp(-e.deltaY * 0.01) });
      },
      { passive: false },
    );
    // La tarjeta gráfica puede vaciarse al cambiar de app: al volver se prepara otra vez
    on(canvas, "webglcontextlost", (e) => {
      e.preventDefault();
      this.painter = null;
    });
    on(canvas, "webglcontextrestored", () => {
      this.painter = createGL(canvas);
      for (const [l, m] of this.meshes) this.painter?.add(l, m);
      this.paintColors();
    });
    on(document, "visibilitychange", () => this.wake());
    const ro = new ResizeObserver(() => this.resize());
    ro.observe(box);
    const io = new IntersectionObserver(([e]) => {
      this.seen = e.isIntersecting;
      this.wake();
    });
    io.observe(box);
    this.off.push(
      () => ro.disconnect(),
      () => io.disconnect(),
    );
    this.resize();
  }

  destroy() {
    this.dead = true;
    cancelAnimationFrame(this.raf);
    this.off.forEach((f) => f());
    this.painter?.dispose();
  }

  // ---- Lo que llega de la página ----
  setCountries(byId: Map<string, State>, team: TeamId | null) {
    this.team = team;
    this.progress.clear();
    this.world.forEach((c, i) => {
      const s = byId.get(c.id);
      const m = this.marks[i];
      m.owner = s?.owner ? rgb(TEAMS[s.owner].color) : null;
      m.progress = !!team && !s?.owner && (s?.progress ?? 0) > 0;
      if (m.progress) this.progress.add(i);
      this.owners[i] = s?.owner ?? null;
    });
    this.paintColors();
  }
  private owners: (TeamId | null)[] = [];
  private paintColors() {
    const table = new Uint8Array(256 * 4 * 4);
    this.world.forEach((_, i) => {
      this.colors[i] = paint(this.owners[i], i === this.selected || i === this.hover);
      this.colors[i].forEach((c, row) => table.set([...c, this.owners[i] ? 255 : 128], (row * 256 + i) * 4));
    });
    this.painter?.colors(table);
    this.wake();
  }
  select(id: string | null) {
    const i = id ? this.world.findIndex((c) => c.id === id) : -1;
    if (i === this.selected) return;
    this.selected = i;
    this.selectedAt = performance.now();
    this.idle = this.selectedAt;
    this.paintColors();
  }
  /** En el móvil, con la ficha abierta abajo, el país elegido sube para que no quede tapado. */
  raise(on: boolean) {
    this.upTo = on ? 1 : 0;
    this.wake();
  }
  focus(id: string) {
    const c = this.world.find((x) => x.id === id);
    if (c) this.flyTo(c.ll[0], c.ll[1], Math.max(this.v.z, c.t <= 2 ? 2.2 : c.t === 3 ? 1.6 : 1.25));
  }
  zoom(f: number) {
    const to = this.fly?.to ?? this.v;
    this.flyTo(to.lam, to.phi, Math.max(0.85, Math.min(MAX_Z, to.z * f)), 420);
  }
  private flyTo(lam: number, phi: number, z: number, ms = 850) {
    this.vel = { lam: 0, phi: 0 };
    this.fly = { from: this.v, to: { lam, phi: Math.max(-60, Math.min(60, phi)), z }, t0: -1, ms };
    this.wake();
  }

  // ---- Dedos y ratón ----
  private at(e: PointerEvent): Finger {
    const r = this.box.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }
  private middle() {
    const f = [...this.fingers.values()];
    return { x: f.reduce((s, p) => s + p.x, 0) / f.length, y: f.reduce((s, p) => s + p.y, 0) / f.length };
  }
  private gap() {
    const [a, b] = [...this.fingers.values()];
    return Math.hypot(a.x - b.x, a.y - b.y) || 1;
  }
  private down(e: PointerEvent) {
    if (e.button > 0) return;
    // Si la pantalla se ha comido el final de otro toque, no se queda un dedo «fantasma»
    if (e.isPrimary) this.fingers.clear();
    if (this.fingers.size >= 2) return;
    this.box.setPointerCapture(e.pointerId);
    this.fingers.set(e.pointerId, this.at(e));
    this.fly = null;
    this.vel = { lam: 0, phi: 0 };
    this.trail = [];
    if (this.fingers.size === 1) {
      this.moved = false;
      this.start = this.middle();
    } else {
      this.moved = true; // que no cuente como tocar un país
      this.spread = this.gap();
    }
    this.start = this.middle();
  }
  private move(e: PointerEvent) {
    if (!this.fingers.has(e.pointerId)) {
      if (e.pointerType === "mouse") this.setHover(this.hit(this.at(e), 4));
      return;
    }
    this.fingers.set(e.pointerId, this.at(e));
    const p = this.middle();
    const dx = p.x - this.start.x;
    const dy = p.y - this.start.y;
    if (!this.moved) {
      if (Math.hypot(dx, dy) < (e.pointerType === "mouse" ? 4 : 8)) return;
      this.moved = true;
      this.start = p; // arranca suave, sin dar un salto
      this.setHover(-1);
      return;
    }
    this.start = p;
    let z = this.v.z;
    if (this.fingers.size === 2) {
      const g = this.gap();
      z *= g / this.spread;
      this.spread = g;
    }
    const k = (57.3 * this.k) / (BASE_R * this.v.z * this.cam().s);
    // Cerca de los polos hace falta girar más para que el mapa siga al dedo
    const wide = Math.min(1.8, 1 / Math.cos((this.v.phi * Math.PI) / 180));
    this.look({ lam: this.v.lam - dx * k * wide, phi: this.v.phi + dy * k, z });
    const now = performance.now();
    this.trail.push({ t: now, lam: -dx * k * wide, phi: dy * k });
    while (this.trail[0].t < now - 90) this.trail.shift();
  }
  private lift(e: PointerEvent, tap: boolean) {
    if (!this.fingers.delete(e.pointerId)) return;
    const now = performance.now();
    this.idle = now;
    if (this.fingers.size) {
      this.start = this.middle();
      this.trail = [];
      return;
    }
    if (!this.moved) {
      if (!tap) return;
      const i = this.hit(this.at(e), e.pointerType === "mouse" ? 5 : 20);
      if (i >= 0) this.onPick(this.world[i].id);
      return;
    }
    // Al soltar, sigue girando con la velocidad que llevaba el dedo
    const t = this.trail.filter((p) => p.t > now - 90);
    if (t.length > 1) {
      const ms = Math.max(16, now - t[0].t);
      const cap = (x: number) => Math.max(-0.5, Math.min(0.5, x));
      this.vel = { lam: cap(t.slice(1).reduce((s, p) => s + p.lam, 0) / ms), phi: cap(t.slice(1).reduce((s, p) => s + p.phi, 0) / ms) };
    }
    this.wake();
  }
  private setHover(i: number) {
    if (i === this.hover) return;
    this.hover = i;
    this.box.style.cursor = i >= 0 ? "pointer" : "";
    this.paintColors();
  }
  /** Qué país hay ahí. Si se toca el mar, vale el más cercano dentro de `slack` puntos de pantalla. */
  private hit(p: Finger, slack: number) {
    const cam = this.cam();
    const [x, y] = [p.x * this.k, p.y * this.k];
    for (const m of this.marks) {
      if (!m.dot) continue;
      const [a, b, d] = project(cam, m.p);
      if (d > 0 && Math.hypot(a - x, b - y) < 7 * cam.s) return m.i;
    }
    const ll = unproject(cam, x, y);
    const mesh = this.meshes.get(this.level()) ?? this.meshes.get("sd");
    if (!ll || !mesh) return -1;
    const on = mesh.parts.find((q) => inside(q, ll[0], ll[1]));
    if (on) return on.i;
    let best = -1;
    let near = slack * this.k;
    for (const q of mesh.parts) {
      const [a, b, d] = project(cam, q.center);
      if (d < -0.2 || Math.hypot(a - x, b - y) > q.reach * cam.R + near) continue;
      for (const r of q.rings) {
        for (let i = 0; i < r.length; i += 2) {
          const [c, e, f] = project(cam, unit([r[i], r[i + 1]]));
          const dist = Math.hypot(c - x, e - y);
          if (f > 0 && dist < near) [best, near] = [q.i, dist];
        }
      }
    }
    return best;
  }

  // ---- Dibujar ----
  private look(v: View) {
    this.v = clampView(v);
    this.idle = performance.now();
    this.wake();
  }
  private level(): Level {
    return this.v.z >= HD_Z ? "hd" : this.v.z >= MD_Z ? "md" : "sd";
  }
  private need(level: Level) {
    if (this.meshes.has(level)) return;
    void loadMesh(level).then((m) => {
      if (!m || this.dead || this.meshes.has(level)) return;
      this.meshes.set(level, m);
      this.painter?.add(level, m);
      this.wake();
    });
  }
  private cam(): Camera {
    return camera(this.v, this.w, this.h, this.up);
  }
  private resize() {
    const r = this.box.getBoundingClientRect();
    if (!r.width || !r.height) return;
    this.k = Math.min(window.devicePixelRatio || 1, this.quality);
    this.w = Math.round(r.width * this.k);
    this.h = Math.round(r.height * this.k);
    for (const c of [this.canvas, this.top]) {
      if (c.width !== this.w) c.width = this.w;
      if (c.height !== this.h) c.height = this.h;
    }
    this.dirty = true;
    this.frame(performance.now()); // en el acto: si no, parpadea al cambiar de tamaño
  }
  private wake() {
    this.dirty = true;
    if (!this.raf && !this.dead && this.seen && !document.hidden) {
      this.last = 0;
      this.raf = requestAnimationFrame((t) => this.loop(t));
    }
  }
  private loop(now: number) {
    this.raf = 0;
    if (this.dead || !this.seen || document.hidden) return;
    const dt = this.last ? Math.min(50, now - this.last) : 16;
    const moving = this.step(now, dt);
    if (moving && this.last && this.fingers.size) this.pace(now - this.last);
    this.last = now;
    if (this.dirty || moving || this.selected >= 0 || this.progress.size) this.frame(now);
    this.raf = requestAnimationFrame((t) => this.loop(t));
  }
  /** Avanza el movimiento. Devuelve si algo se ha movido. */
  private step(now: number, dt: number) {
    let moving = this.fingers.size > 0 && this.dirty;
    if (Math.abs(this.up - this.upTo) > 0.002) {
      this.up += (this.upTo - this.up) * (1 - Math.exp(-dt / 110));
      moving = true;
    } else this.up = this.upTo;
    const f = this.fly;
    if (f) {
      if (f.t0 < 0) f.t0 = now;
      const k = Math.min(1, (now - f.t0) / f.ms);
      const e = 1 - Math.pow(1 - k, 3);
      const dl = ((((f.to.lam - f.from.lam + 180) % 360) + 360) % 360) - 180;
      this.v = clampView({ lam: f.from.lam + dl * e, phi: f.from.phi + (f.to.phi - f.from.phi) * e, z: f.from.z * Math.pow(f.to.z / f.from.z, e) });
      if (k >= 1) this.fly = null;
      this.idle = now;
      moving = true;
    } else if (!this.fingers.size && Math.hypot(this.vel.lam, this.vel.phi) * this.v.z > 0.0015) {
      this.v = clampView({ ...this.v, lam: this.v.lam + this.vel.lam * dt, phi: this.v.phi + this.vel.phi * dt });
      const drag = Math.exp(-dt / 320);
      this.vel = { lam: this.vel.lam * drag, phi: this.vel.phi * drag };
      this.idle = now;
      moving = true;
    } else if (!this.fingers.size && !this.still && this.selected < 0 && this.hover < 0 && now - this.idle > 3000) {
      this.v = clampView({ ...this.v, lam: this.v.lam + 0.0024 * dt });
      moving = true;
    }
    return moving;
  }
  /**
   * Si el móvil no llega, baja un punto la nitidez: antes un poco menos fino que a trompicones. Si con eso no va
   * más rápido (el ahorro de batería del iPhone pone el tope en 30 imágenes por segundo), se deja como estaba.
   */
  private pace(ms: number) {
    if (this.settled || ms > 400) return;
    this.times.push(ms);
    if (this.times.length < 24) return;
    const typical = [...this.times].sort((a, b) => a - b)[12];
    this.times = [];
    const set = (q: number) => {
      this.quality = q;
      this.resize();
    };
    if (this.before && typical > this.before * 0.85) {
      this.settled = true;
      return set(this.quality === 1 ? 1.5 : 2);
    }
    this.before = 0;
    if (typical < 24 || this.k <= 1) return;
    this.before = typical;
    set(this.k > 1.5 ? 1.5 : 1);
  }
  private frame(now: number) {
    if (!this.w) return;
    this.dirty = false;
    const cam = this.cam();
    if (this.v.z >= MD_Z * 0.85) this.need("md");
    if (this.v.z >= HD_Z * 0.8) this.need("hd");
    let level = this.level();
    if (level === "hd" && !this.meshes.has("hd")) level = "md";
    if (this.painter)
      this.painter.draw({ cam, level, selected: this.selected, progress: this.progress, progressColor: rgb(TEAMS[this.team ?? "azul"].color), now: this.still ? 0 : now, plain: this.quality <= 1 && window.devicePixelRatio > 1 });
    else this.simple?.(cam, this.colors, this.selected);
    drawOverlay(this.g, cam, this.marks, { selected: this.selected, hover: this.hover, selectedAt: this.selectedAt, now, teamColor: this.team && TEAMS[this.team].color, still: this.still });
  }
}
