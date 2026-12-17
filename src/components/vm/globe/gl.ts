import type { Camera } from "./camera";
import { LINE, type Level, type Mesh, type Part } from "./mesh";
import type { RGB } from "./paint";

/**
 * El globo pintado por la tarjeta gráfica (WebGL2). Los países se suben una sola vez; al girar o acercar solo
 * cambian unos pocos números, así que va fluido también en móviles sencillos.
 */
const SLOTS = 256; // países que caben en la tabla de colores
const GRID_ID = 255;

const HEAD = `#version 300 es
precision highp float;
uniform mat3 uM; uniform vec2 uC; uniform float uR; uniform vec2 uRes; uniform vec2 uOff;
vec3 spin(vec3 p){ return p*uM; }
vec2 place(vec3 q){ return uC+vec2(q.x,-q.y)*uR+uOff; }
vec4 clip(vec2 px){ return vec4(px.x/uRes.x*2.-1.,1.-px.y/uRes.y*2.,0.,1.); }
`;
const TABLE = `uniform sampler2D uTab; uniform int uRow; uniform vec4 uSolid;
vec4 tint(float id){ return uSolid.a>0. ? uSolid : texelFetch(uTab,ivec2(int(id+.5),uRow),0); }
`;
const FRAG = `#version 300 es
precision highp float;
uniform vec2 uC; uniform float uR; uniform vec2 uRes; out vec4 o;
vec2 at(){ return vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y); }
`;

const FILL_V = `${HEAD}${TABLE}in vec4 aP; out float vZ; flat out vec4 vCol;
void main(){ vec3 q=spin(aP.xyz); vZ=q.z; vCol=tint(aP.w); gl_Position=clip(place(q)); }`;
const FILL_F = `${FRAG}uniform float uHatch; in float vZ; flat in vec4 vCol;
void main(){ vec2 p=at(); if(vZ<0.||distance(p,uC)>uR) discard;
 vec3 c=vCol.rgb;
 if(uHatch>0.&&vCol.a<.75){ float k=mod((p.x+p.y)*.70711/uHatch,7.); c=mix(c,vec3(1.),.1*smoothstep(0.,.5,k)*(1.-smoothstep(2.2,2.7,k))); }
 o=vec4(c,1.); }`;

// Cada tramo de frontera es una cápsula: puntas redondas y borde suave sin coste
const LINE_V = `${HEAD}${TABLE}uniform float uW; in vec4 aA; in float aDa; in vec3 aB; in float aDb;
out float vZ; out vec3 vL; out float vD; flat out vec4 vCol;
void main(){ vec3 a=spin(aA.xyz),b=spin(aB); int k=gl_VertexID;
 vec2 e=vec2((k==1||k==2||k==4)?1.:0.,(k==2||k==4||k==5)?1.:-1.);
 vec2 A=place(a),B=place(b),d=B-A; float l=length(d); d=l>1e-4?d/l:vec2(1.,0.);
 float g=uW*.5+1.; float s=e.x>.5?l+g:-g;
 vZ=mix(a.z,b.z,e.x); vL=vec3(s,e.y*g,l); vD=mix(aDa,aDb,e.x)*uR; vCol=tint(aA.w);
 gl_Position=(aDb<=0.||(a.z<0.&&b.z<0.))?vec4(2.,2.,2.,1.):clip(A+d*s+vec2(-d.y,d.x)*e.y*g); }`;
const LINE_F = `${FRAG}uniform float uW; uniform float uFlat; uniform vec3 uDash; in float vZ; in vec3 vL; in float vD; flat in vec4 vCol;
void main(){ if(vZ<0.||distance(at(),uC)>uR) discard;
 float d=uFlat>0.?abs(vL.y):length(vec2(vL.x-clamp(vL.x,0.,vL.z),vL.y));
 if(uFlat>0.&&(vL.x<0.||vL.x>vL.z)) discard;
 float a=clamp(uW*.5+.5-d,0.,1.)*min(1.,uW);
 if(uDash.x>0.&&mod(vD+uDash.z,uDash.x)>uDash.y) discard;
 if(a<.01) discard;
 a*=uFlat>0.?uFlat:1.; o=vec4(vCol.rgb*a,a); }`;

const FULL_V = `#version 300 es
void main(){ vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.); gl_Position=vec4(p,0.,1.); }`;
const OCEAN_F = `${FRAG}uniform float uS;
void main(){ vec2 p=at(); float d=distance(p,uC); float in_=clamp(uR-d+.5,0.,1.);
 float g=length((p-uC-vec2(0.,uR*1.08))/vec2(uR*.8,uR*.09)); float f=.45*max(0.,1.-g)*(1.-in_);
 float t=distance(p,uC+uR*vec2(-.24,-.36))/(uR*1.56);
 vec3 c=t<.5?mix(vec3(.424,.769,1.),vec3(.227,.573,.925),t*2.):mix(vec3(.227,.573,.925),vec3(.114,.369,.78),min(1.,t*2.-1.));
 o=vec4(c*in_,in_+f); }`;
const LIGHT_F = `${FRAG}uniform float uS;
void main(){ vec2 p=at(); float d=distance(p,uC); float in_=clamp(uR-d+.5,0.,1.);
 float a=.45*clamp((distance(p,uC+uR*vec2(.2,.28))/(uR*1.24)-.6)/.4,0.,1.)*in_;
 float w=.55*max(0.,1.-distance(p,uC+uR*vec2(-.4,-.56))/(uR*.84))*in_;
 float r=.6*clamp(max(.6,.6*uS)+.5-abs(d-uR),0.,1.);
 vec4 c=vec4(vec3(.039,.165,.42)*a,a); c=vec4(vec3(w),w)+c*(1.-w); o=vec4(vec3(.745,.902,1.)*r,r)+c*(1.-r); }`;
// Sombra y brillo: se pintan en pequeño y se estiran, que ya sale borroso
const BLUR_F = `${FRAG}uniform sampler2D uTex; uniform vec2 uOff; uniform float uRad; uniform float uA;
void main(){ vec2 p=at(); if(distance(p,uC)>uR) discard; vec2 q=p-uOff; vec4 c=vec4(0.); float n=0.;
 for(int i=0;i<9;i++){ float k=float(i); float r=sqrt(k/8.); vec2 d=vec2(cos(k*2.39996),sin(k*2.39996))*r*uRad; vec2 u=(q+d)/uRes; float w=1.-.5*r; c+=texture(uTex,vec2(u.x,1.-u.y))*w; n+=w; }
 o=c/n*uA; }`;

type Prog = { p: WebGLProgram; u: Record<string, WebGLUniformLocation | null> };
type Up = { mesh: Mesh; tri: WebGLVertexArrayObject; seg: WebGLVertexArrayObject; segBuf: WebGLBuffer };
type Run = [first: number, count: number];
export type Frame = {
  cam: Camera;
  level: Level;
  selected: number;
  progress: Set<number>;
  progressColor: RGB;
  now: number;
  /** Sin sombra ni brillo: solo si el móvil va justo */
  plain: boolean;
};
export type Painter = {
  has(level: Level): boolean;
  add(level: Level, mesh: Mesh): void;
  colors(table: Uint8Array): void;
  draw(f: Frame): void;
  dispose(): void;
};

/** null si el navegador no puede: entonces se usa el dibujo sencillo. */
export function createGL(canvas: HTMLCanvasElement): Painter | null {
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: true, premultipliedAlpha: true, depth: false, stencil: false, powerPreference: "high-performance" });
  if (!gl) return null;
  const build = (v: string, f: string): Prog | null => {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]] as const) {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      gl.attachShader(p, s);
    }
    ["aP", "aA", "aDa", "aB", "aDb"].forEach((n, i) => gl.bindAttribLocation(p, i === 0 ? 0 : i - 1, n));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      if (!gl.isContextLost()) console.warn("Globo:", gl.getProgramInfoLog(p), ...(gl.getAttachedShaders(p) ?? []).map((s) => gl.getShaderInfoLog(s)));
      return null;
    }
    const u: Prog["u"] = {};
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
      const n = gl.getActiveUniform(p, i)!.name;
      u[n] = gl.getUniformLocation(p, n);
    }
    return { p, u };
  };
  const [fill, line, ocean, light, blur] = [build(FILL_V, FILL_F), build(LINE_V, LINE_F), build(FULL_V, OCEAN_F), build(FULL_V, LIGHT_F), build(FULL_V, BLUR_F)];
  if (!fill || !line || !ocean || !light || !blur) return null;

  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const empty = gl.createVertexArray()!;
  const texture = () => {
    const t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    return t;
  };
  const table = texture();
  for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, SLOTS, 4, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  // Lienzo pequeño de la sombra y del brillo
  const small = [0, 1].map(() => {
    const t = texture();
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
    return { t, fb: gl.createFramebuffer()!, w: 0, h: 0 };
  });

  function bindSegs(buf: WebGLBuffer, first: number) {
    gl!.bindBuffer(gl!.ARRAY_BUFFER, buf);
    const st = LINE * 4;
    const at = first * st;
    gl!.vertexAttribPointer(0, 4, gl!.FLOAT, false, st, at);
    gl!.vertexAttribPointer(1, 1, gl!.FLOAT, false, st, at + 16);
    gl!.vertexAttribPointer(2, 3, gl!.FLOAT, false, st, at + st);
    gl!.vertexAttribPointer(3, 1, gl!.FLOAT, false, st, at + st + 16);
  }
  function segs(data: Float32Array) {
    const vao = gl!.createVertexArray()!;
    const buf = gl!.createBuffer()!;
    gl!.bindVertexArray(vao);
    gl!.bindBuffer(gl!.ARRAY_BUFFER, buf);
    gl!.bufferData(gl!.ARRAY_BUFFER, data, gl!.STATIC_DRAW);
    for (let i = 0; i < 4; i++) {
      gl!.enableVertexAttribArray(i);
      gl!.vertexAttribDivisor(i, 1);
    }
    bindSegs(buf, 0);
    return { vao, buf };
  }
  // Paralelos y meridianos, para que se note que es una bola que gira
  const gridData: number[] = [];
  const rad = Math.PI / 180;
  const addLine = (n: number, at: (i: number) => [number, number]) => {
    for (let i = 0; i < n; i++) {
      const [lon, lat] = at(i).map((x) => x * rad);
      gridData.push(Math.cos(lat) * Math.cos(lon), Math.cos(lat) * Math.sin(lon), Math.sin(lat), GRID_ID, i);
    }
  };
  for (const lat of [-60, -30, 0, 30, 60]) addLine(91, (i) => [-180 + i * 4, lat]);
  for (let k = 0; k < 12; k++) addLine(46, (i) => [-180 + k * 30, -90 + i * 4]);
  const grid = segs(new Float32Array(gridData));
  const meshes = new Map<Level, Up>();

  const aim = (pr: Prog, cam: Camera, k = 1, w = cam.w, h = cam.h) => {
    gl.useProgram(pr.p);
    if (pr.u.uM) gl.uniformMatrix3fv(pr.u.uM, false, cam.m);
    gl.uniform2f(pr.u.uC, cam.cx * k, cam.cy * k);
    gl.uniform1f(pr.u.uR, cam.R * k);
    gl.uniform2f(pr.u.uRes, w, h);
    if (pr.u.uOff) gl.uniform2f(pr.u.uOff, 0, 0);
    if (pr.u.uTab) gl.uniform1i(pr.u.uTab, 0);
  };
  const fills = (u: Up, runs: Run[]) => {
    gl.bindVertexArray(u.tri);
    for (const [a, n] of runs) gl.drawElements(gl.TRIANGLES, n, gl.UNSIGNED_INT, a * 4);
  };
  const strokes = (vao: WebGLVertexArrayObject, buf: WebGLBuffer, runs: Run[]) => {
    gl.bindVertexArray(vao);
    for (const [a, n] of runs) {
      bindSegs(buf, a);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, n);
    }
  };
  /** Junta los países seguidos en una sola orden. */
  const merge = (parts: Part[]) => {
    const tri: Run[] = [];
    const seg: Run[] = [];
    for (const p of parts) {
      const a = tri.at(-1);
      if (a && a[0] + a[1] === p.tri0) a[1] += p.tris;
      else tri.push([p.tri0, p.tris]);
      const b = seg.at(-1);
      if (b && b[0] + b[1] + 1 === p.seg0) b[1] += p.segs + 1;
      else seg.push([p.seg0, p.segs]);
    }
    return { tri, seg };
  };
  const visible = (cam: Camera, parts: Part[]) =>
    parts.filter(({ center: c, reach }) => {
      const m = cam.m;
      if (m[6] * c[0] + m[7] * c[1] + m[8] * c[2] < -reach) return false;
      const r = reach * cam.R + 16 * cam.s;
      const x = cam.cx + (m[0] * c[0] + m[1] * c[1] + m[2] * c[2]) * cam.R;
      const y = cam.cy - (m[3] * c[0] + m[4] * c[1] + m[5] * c[2]) * cam.R;
      return x > -r && x < cam.w + r && y > -r && y < cam.h + r;
    });
  let owned = new Set<number>();

  return {
    has: (level) => meshes.has(level),
    add(level, mesh) {
      const tri = gl.createVertexArray()!;
      gl.bindVertexArray(tri);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, mesh.points, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 16, 0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.index, gl.STATIC_DRAW);
      const s = segs(mesh.lines);
      meshes.set(level, { mesh, tri, seg: s.vao, segBuf: s.buf });
    },
    colors(data) {
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, table);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, SLOTS, 4, gl.RGBA, gl.UNSIGNED_BYTE, data);
      owned = new Set();
      for (let i = 0; i < SLOTS; i++) if (data[i * 4 + 3] === 255) owned.add(i);
    },
    draw({ cam, level, selected, progress, progressColor, now, plain }) {
      if (gl.isContextLost()) return;
      const { w, h, s } = cam;
      const u = meshes.get(level) ?? meshes.get("sd");
      const sd = meshes.get("sd") ?? u;
      const fine = u !== meshes.get("sd");
      const z = cam.view.z;
      const lift = Math.min(8, Math.max(3.5, 5 * Math.sqrt(z))) * s; // alto del relieve
      // Las fronteras no encajan al milímetro: un trazo del color de cada país tapa los huecos
      // Con tope: al acercar, un trazo gordo del color del equipo se comía a los países vecinos (Pau, 17-12-2026)
      const seal = (fine ? 1.2 + z * 0.15 : Math.min(2.4, 1.6 + z * 0.5)) * s;
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, table);

      // Sombra de la tierra y brillo de los equipos, en pequeño
      const soft = !plain && sd;
      if (soft) {
        const k = 0.25;
        const parts = visible(cam, sd.mesh.parts);
        const groups = [parts, parts.filter((p) => owned.has(p.i))];
        small.forEach((b, n) => {
          const [bw, bh] = [Math.ceil(w * k), Math.ceil(h * k)];
          if (b.w !== bw || b.h !== bh) {
            gl.activeTexture(gl.TEXTURE1);
            gl.bindTexture(gl.TEXTURE_2D, b.t);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, bw, bh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
            gl.bindFramebuffer(gl.FRAMEBUFFER, b.fb);
            gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, b.t, 0);
            Object.assign(b, { w: bw, h: bh });
            gl.bindTexture(gl.TEXTURE_2D, null);
            gl.activeTexture(gl.TEXTURE0);
          }
          gl.bindFramebuffer(gl.FRAMEBUFFER, b.fb);
          gl.viewport(0, 0, bw, bh);
          gl.clearColor(0, 0, 0, 0);
          gl.clear(gl.COLOR_BUFFER_BIT);
          aim(fill, cam, k, w * k, h * k);
          gl.uniform1f(fill.u.uHatch, 0);
          gl.uniform1i(fill.u.uRow, 0);
          if (n === 0) gl.uniform4f(fill.u.uSolid, 0.024, 0.137, 0.369, 1);
          else gl.uniform4f(fill.u.uSolid, 0, 0, 0, 0);
          fills(sd, merge(groups[n]).tri);
        });
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      }

      gl.viewport(0, 0, w, h);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      const full = (pr: Prog) => {
        gl.bindVertexArray(empty);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        return pr;
      };
      aim(ocean, cam);
      full(ocean);

      aim(line, cam);
      gl.uniform1f(line.u.uW, Math.max(1, 0.7 * s));
      gl.uniform1f(line.u.uFlat, 0.12);
      gl.uniform3f(line.u.uDash, 0, 0, 0);
      gl.uniform4f(line.u.uSolid, 1, 1, 1, 1);
      gl.uniform1i(line.u.uRow, 0);
      strokes(grid.vao, grid.buf, [[0, gridData.length / LINE - 1]]);
      gl.uniform1f(line.u.uFlat, 0);

      const haze = (n: number, dx: number, dy: number, radius: number, a: number) => {
        aim(blur, cam);
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, small[n].t);
        gl.uniform1i(blur.u.uTex, 1);
        gl.uniform2f(blur.u.uOff, dx, dy);
        gl.uniform1f(blur.u.uRad, radius);
        gl.uniform1f(blur.u.uA, a);
        full(blur);
        gl.bindTexture(gl.TEXTURE_2D, null);
        gl.activeTexture(gl.TEXTURE0);
      };
      if (u) {
        const runs = merge(visible(cam, u.mesh.parts));
        const land = (row: number, dy: number, width: number, hatch: number) => {
          aim(line, cam);
          gl.uniform2f(line.u.uOff, 0, dy);
          gl.uniform1i(line.u.uRow, row);
          gl.uniform4f(line.u.uSolid, 0, 0, 0, 0);
          gl.uniform1f(line.u.uW, width);
          strokes(u.seg, u.segBuf, runs.seg);
          if (row > 1) return;
          aim(fill, cam);
          gl.uniform2f(fill.u.uOff, 0, dy);
          gl.uniform1i(fill.u.uRow, row);
          gl.uniform4f(fill.u.uSolid, 0, 0, 0, 0);
          gl.uniform1f(fill.u.uHatch, hatch);
          fills(u, runs.tri);
        };
        if (soft) haze(0, lift * 0.7, lift * 1.8, 5 * s, 0.5);
        land(1, lift, seal, 0); // canto, un poco más abajo: da el relieve
        if (soft) haze(1, 0, 0, 5 * s, 0.3); // brillo de los equipos, suave: antes el color se difuminaba fuera del país
        land(2, fine ? -s : -lift * 0.35, fine ? 1.5 * s : seal + 1.2 * s, 0); // bisel de luz
        land(0, 0, seal, s); // el país
        land(3, 0, Math.max(1, 0.9 * s), 0); // frontera
        const outline = (id: number, width: number, c: RGB, dash: boolean) => {
          const p = u.mesh.parts.find((x) => x.i === id);
          if (!p) return;
          aim(line, cam);
          gl.uniform4f(line.u.uSolid, c[0] / 255, c[1] / 255, c[2] / 255, 1);
          gl.uniform1f(line.u.uW, width * s);
          gl.uniform3f(line.u.uDash, dash ? 7 * s : 0, 4 * s, ((now / 800) % 1) * 14 * s);
          strokes(u.seg, u.segBuf, [[p.seg0, p.segs]]);
          gl.uniform3f(line.u.uDash, 0, 0, 0);
        };
        for (const id of progress) if (id !== selected) outline(id, 2.2, progressColor, true);
        if (selected >= 0) outline(selected, 2.8, [255, 255, 255], false);
      }
      aim(light, cam);
      gl.uniform1f(light.u.uS, s);
      full(light);
    },
    dispose() {
      // Soltar ya la memoria de la tarjeta: los móviles solo dejan unos pocos lienzos de estos a la vez
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
