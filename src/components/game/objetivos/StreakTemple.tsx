import type { ReactNode } from "react";

/** Piezas de un templo: con esta racha seguida se termina. */
export const TEMPLE_PIECES = 30;

/**
 * El templo de la racha: cada día de racha pone una pieza (3 escalones, 6 columnas de 3 tambores,
 * arquitrabe, friso, frontón y la cumbrera). Con {TEMPLE_PIECES} días seguidos queda terminado y empieza otro.
 * Dibujo en SVG con el aire de las ilustraciones de la escuela: cielo claro, nubes, mar, cipreses y piedra blanca.
 */

type Shape = (p: { fill: string; stroke?: string; dash?: boolean }) => ReactNode;

const COLS = Array.from({ length: 6 }, (_, i) => 277 + i * 49.2);
const SEG: [number, number][] = [
  [248, 349],
  [349, 451],
  [451, 552],
];

function pieces(): { name: string; shape: Shape }[] {
  const out: { name: string; shape: Shape }[] = [];
  const rect = (x: number, y: number, w: number, h: number, rx = 2): Shape =>
    function R({ fill, stroke, dash }) {
      return <rect x={x} y={y} width={w} height={h} rx={rx} fill={fill} stroke={stroke} strokeWidth={stroke ? 1.5 : 0} strokeDasharray={dash ? "5 4" : undefined} />;
    };
  // 1–3: escalones
  [
    [210, 330, 380, 15],
    [225, 315, 350, 15],
    [240, 300, 320, 15],
  ].forEach(([x, y, w, h], i) => out.push({ name: `Escalón ${i + 1}`, shape: rect(x, y, w, h, 3) }));
  // 4–21: columnas, por alturas (todas suben a la vez)
  for (let level = 0; level < 3; level++)
    for (const cx of COLS) {
      const y = 260 - level * 40;
      out.push({
        name: level === 2 ? "Capitel" : "Tambor de columna",
        shape:
          level === 2
            ? function Cap({ fill, stroke, dash }) {
                return (
                  <g stroke={stroke} strokeWidth={stroke ? 1.5 : 0} strokeDasharray={dash ? "5 4" : undefined}>
                    <rect x={cx - 15} y={y + 8} width={30} height={32} rx={1} fill={fill} />
                    <rect x={cx - 21} y={y} width={42} height={9} rx={2} fill={fill} />
                  </g>
                );
              }
            : rect(cx - 15, y, 30, 40, 1),
      });
    }
  // 22–24: arquitrabe · 25–27: friso
  SEG.forEach(([a, b]) => out.push({ name: "Arquitrabe", shape: rect(a, 164, b - a, 16, 1) }));
  SEG.forEach(([a, b]) =>
    out.push({
      name: "Friso",
      shape: function F({ fill, stroke, dash }) {
        return (
          <g>
            <rect x={a} y={146} width={b - a} height={18} rx={1} fill={fill} stroke={stroke} strokeWidth={stroke ? 1.5 : 0} strokeDasharray={dash ? "5 4" : undefined} />
            {!stroke && [0.2, 0.5, 0.8].map((t) => <rect key={t} x={a + (b - a) * t - 3} y={149} width={6} height={12} rx={1} fill="#e6dac0" />)}
          </g>
        );
      },
    }),
  );
  // 28–29: frontón · 30: cumbrera
  out.push({
    name: "Frontón (izquierda)",
    shape: function P({ fill, stroke, dash }) {
      return <polygon points="236,146 400,146 400,94" fill={fill} stroke={stroke} strokeWidth={stroke ? 1.5 : 0} strokeDasharray={dash ? "5 4" : undefined} strokeLinejoin="round" />;
    },
  });
  out.push({
    name: "Frontón (derecha)",
    shape: function P({ fill, stroke, dash }) {
      return <polygon points="400,146 564,146 400,94" fill={fill} stroke={stroke} strokeWidth={stroke ? 1.5 : 0} strokeDasharray={dash ? "5 4" : undefined} strokeLinejoin="round" />;
    },
  });
  out.push({
    name: "Cumbrera",
    shape: function C({ fill, stroke, dash }) {
      return (
        <g stroke={stroke} strokeWidth={stroke ? 1.5 : 0} strokeDasharray={dash ? "5 4" : undefined}>
          <circle cx={400} cy={86} r={9} fill={stroke ? fill : "#f6c945"} />
          <circle cx={236} cy={141} r={6} fill={stroke ? fill : "#f6c945"} />
          <circle cx={564} cy={141} r={6} fill={stroke ? fill : "#f6c945"} />
        </g>
      );
    },
  });
  return out;
}
const PIECES = pieces();

function Cypress({ x, y, h }: { x: number; y: number; h: number }) {
  return (
    <g>
      <rect x={x - 2} y={y - 8} width={4} height={10} rx={1} fill="#b48a5a" />
      <path d={`M ${x} ${y - h} C ${x + h * 0.28} ${y - h * 0.6}, ${x + h * 0.26} ${y - h * 0.1}, ${x} ${y - 4} C ${x - h * 0.26} ${y - h * 0.1}, ${x - h * 0.28} ${y - h * 0.6}, ${x} ${y - h} Z`} fill="url(#st-tree)" />
    </g>
  );
}

function Cloud({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} filter="url(#st-soft)">
      <ellipse cx={0} cy={10} rx={58} ry={14} fill="#fff" />
      <circle cx={-22} cy={0} r={20} fill="#fff" />
      <circle cx={8} cy={-8} r={26} fill="#fff" />
      <circle cx={36} cy={4} r={16} fill="#fff" />
    </g>
  );
}

export default function StreakTemple({ streak }: { streak: number }) {
  const done = Math.max(0, streak);
  const finished = Math.floor(done / TEMPLE_PIECES);
  // Justo al terminar uno se ve terminado; al día siguiente empieza el nuevo
  const placed = done > 0 && done % TEMPLE_PIECES === 0 ? TEMPLE_PIECES : done % TEMPLE_PIECES;
  const complete = placed === TEMPLE_PIECES;
  const next = complete ? null : PIECES[placed];

  return (
    <div>
      <svg viewBox="0 0 800 420" role="img" aria-label={`Templo de la racha: ${placed} de ${TEMPLE_PIECES} piezas`} className="block h-auto w-full">
        <defs>
          <linearGradient id="st-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#9fcdf6" />
            <stop offset="1" stopColor="#e6f2fd" />
          </linearGradient>
          <linearGradient id="st-sea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#a8d3f2" />
            <stop offset="1" stopColor="#cfe6f7" />
          </linearGradient>
          <linearGradient id="st-hill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#f6eedc" />
            <stop offset="1" stopColor="#e9dcc0" />
          </linearGradient>
          <linearGradient id="st-stone" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#fffdf6" />
            <stop offset="1" stopColor="#efe4cd" />
          </linearGradient>
          <linearGradient id="st-col" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#fffcf3" />
            <stop offset=".55" stopColor="#f5ecda" />
            <stop offset="1" stopColor="#dccfb2" />
          </linearGradient>
          <linearGradient id="st-tree" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#8fcf7e" />
            <stop offset="1" stopColor="#4e9a55" />
          </linearGradient>
          <radialGradient id="st-sun">
            <stop offset="0" stopColor="#ffe9a3" />
            <stop offset=".55" stopColor="#ffd970" />
            <stop offset="1" stopColor="#ffd970" stopOpacity="0" />
          </radialGradient>
          <filter id="st-soft" x="-20%" y="-20%" width="140%" height="160%">
            <feDropShadow dx="0" dy="4" stdDeviation="4" floodColor="#7aa7d6" floodOpacity=".25" />
          </filter>
          <filter id="st-shadow" x="-10%" y="-10%" width="120%" height="130%">
            <feDropShadow dx="0" dy="6" stdDeviation="6" floodColor="#a08a5c" floodOpacity=".25" />
          </filter>
        </defs>

        {/* Cielo, sol, nubes y mar */}
        <rect width="800" height="420" fill="url(#st-sky)" />
        <circle cx="725" cy="150" r="70" fill="url(#st-sun)" />
        <circle cx="725" cy="150" r="28" fill="#ffe17a" />
        <Cloud x={300} y={60} s={1.1} />
        <Cloud x={720} y={170} s={0.9} />
        <Cloud x={520} y={36} s={0.6} />
        <rect y="250" width="800" height="100" fill="url(#st-sea)" />
        <path d="M0 262 H800" stroke="#fff" strokeOpacity=".6" strokeWidth="2" />
        {[90, 520, 700].map((x) => (
          <path key={x} d={`M${x} 290 h40`} stroke="#fff" strokeOpacity=".7" strokeWidth="3" strokeLinecap="round" />
        ))}

        {/* Acantilados claros a la izquierda, por terrazas, y un islote en el mar */}
        <g>
          <path d="M0 120 C 30 112, 70 112, 96 124 L 120 168 C 150 170, 175 176, 190 196 L 205 250 C 230 258, 240 280, 236 330 H0 Z" fill="url(#st-hill)" />
          <path d="M0 120 C 30 112, 70 112, 96 124 L 102 136 C 70 128, 30 128, 0 136 Z" fill="#fffaf0" />
          <path d="M120 168 C 150 170, 175 176, 190 196 L 192 204 C 170 188, 146 182, 118 180 Z" fill="#fffaf0" />
          <path d="M60 170 h40 v34 h-40 Z M20 220 h56 v40 h-56 Z M120 230 h44 v36 h-44 Z" fill="#fbf4e3" opacity=".9" />
          <Cypress x={40} y={124} h={70} />
          <Cypress x={74} y={120} h={54} />
          <Cypress x={150} y={176} h={60} />
        </g>
        <path d="M748 268 C 760 246, 790 244, 800 252 V270 Z" fill="#e9dcc0" />

        {/* Colina */}
        <path d="M0 360 C 120 300, 230 318, 400 322 C 560 326, 690 300, 800 340 V420 H0 Z" fill="url(#st-hill)" />
        <path d="M0 395 C 200 370, 600 372, 800 392 V420 H0 Z" fill="#e3d4b4" opacity=".6" />
        <Cypress x={110} y={352} h={120} />
        <Cypress x={150} y={346} h={88} />
        <Cypress x={670} y={340} h={110} />
        <Cypress x={712} y={350} h={80} />

        {/* Andamio de madera mientras se construye */}
        {!complete && (
          <g opacity=".95">
            <rect x="180" y="200" width="5" height="132" rx="2" fill="#c49463" />
            <rect x="200" y="200" width="5" height="132" rx="2" fill="#c49463" />
            {Array.from({ length: 8 }, (_, i) => (
              <rect key={i} x="180" y={210 + i * 16} width="25" height="3.5" rx="1.5" fill="#d8ab7b" />
            ))}
            {/* Grúa con la siguiente piedra */}
            <rect x="606" y="70" width="7" height="262" rx="3" fill="#c49463" />
            <rect x="500" y="68" width="120" height="7" rx="3" fill="#c49463" />
            <g className="st-swing" style={{ transformOrigin: "520px 75px" }}>
              <line x1="520" y1="75" x2="520" y2="112" stroke="#8a6a48" strokeWidth="2" />
              <rect x="504" y="112" width="32" height="18" rx="3" fill="url(#st-stone)" stroke="#e1d3b5" />
            </g>
          </g>
        )}

        {/* El templo: las piezas puestas, la última cayendo en su sitio y la siguiente marcada */}
        <g filter="url(#st-shadow)">
          {PIECES.slice(0, placed).map((p, i) => (
            <g key={i} className={i === placed - 1 && !complete ? "st-drop" : undefined}>
              {p.shape({ fill: i >= 3 && i < 21 ? "url(#st-col)" : "url(#st-stone)" })}
            </g>
          ))}
        </g>
        {/* El templo entero, en blanco suave: lo que están construyendo */}
        {!complete && (
          <g opacity=".55">
            {PIECES.slice(placed + 1).map((p, i) => (
              <g key={i}>{p.shape({ fill: "rgba(255,255,255,.18)", stroke: "rgba(255,255,255,.9)", dash: true })}</g>
            ))}
          </g>
        )}
        {next && <g className="st-next">{next.shape({ fill: "rgba(255,255,255,.35)", stroke: "#e8590c", dash: true })}</g>}

        {complete && (
          <g>
            <rect x="397" y="40" width="3" height="40" fill="#8a6a48" />
            <path d="M400 42 h30 l-8 8 l8 8 h-30 Z" fill="#0b57d0" />
          </g>
        )}
      </svg>
      <div className="flex flex-wrap items-center justify-between gap-3 px-6 pb-6 pt-5 sm:px-8">
        <div>
          <p className="text-[20px] font-semibold tracking-[-0.02em] text-[#1f1f1f]">
            {complete ? "¡Templo terminado!" : placed === 0 ? "El templo está por empezar" : `Pieza ${placed} de ${TEMPLE_PIECES}`}
          </p>
          <p className="mt-0.5 text-[14px] text-[#5f6368]">
            {complete
              ? "Mañana empiezas el siguiente."
              : next
                ? `Mañana toca: ${next.name.toLowerCase()}. Faltan ${TEMPLE_PIECES - placed} ${TEMPLE_PIECES - placed === 1 ? "día" : "días"}.`
                : ""}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-full bg-[#fff1e6] px-3.5 py-1.5 text-[14px] font-semibold text-[#e8590c]">
            {finished} {finished === 1 ? "templo terminado" : "templos terminados"}
          </span>
        </div>
      </div>
      <div className="mx-6 mb-6 h-[6px] overflow-hidden rounded-full bg-black/[.07] sm:mx-8">
        <div className="h-full rounded-full bg-[#e8590c]" style={{ width: `${(placed / TEMPLE_PIECES) * 100}%` }} />
      </div>
    </div>
  );
}
