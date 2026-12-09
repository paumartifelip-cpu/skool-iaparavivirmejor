import type { ReactNode } from "react";
import { TEMPLE_PIECES, templeAt, templeGiftText, type Temple, type TempleTheme } from "@/lib/game/temples";

export { TEMPLE_PIECES };

/**
 * El templo de la racha: cada día de racha pone una pieza (3 escalones, 6 columnas de 3 tambores,
 * arquitrabe, friso, frontón y la cumbrera). Con TEMPLE_PIECES días seguidos queda terminado, te llevas su premio,
 * se guarda en tu colección y empiezas el siguiente (cada uno distinto: Atenea, Apolo, Poseidón, Artemisa, Hera, Zeus).
 * Dibujo en SVG con el aire de las ilustraciones de la escuela: cielo claro, nubes, mar, cipreses y piedra.
 */

type Shape = (p: { fill: string; stroke?: string; dash?: boolean; accent?: string }) => ReactNode;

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
    shape: function C({ fill, stroke, dash, accent }) {
      return (
        <g stroke={stroke} strokeWidth={stroke ? 1.5 : 0} strokeDasharray={dash ? "5 4" : undefined}>
          <circle cx={400} cy={86} r={9} fill={stroke ? fill : (accent ?? "#f6c945")} />
          <circle cx={236} cy={141} r={6} fill={stroke ? fill : (accent ?? "#f6c945")} />
          <circle cx={564} cy={141} r={6} fill={stroke ? fill : (accent ?? "#f6c945")} />
        </g>
      );
    },
  });
  return out;
}
const PIECES = pieces();

function Cypress({ x, y, h, u }: { x: number; y: number; h: number; u: string }) {
  return (
    <g>
      <rect x={x - 2} y={y - 8} width={4} height={10} rx={1} fill="#b48a5a" />
      <path d={`M ${x} ${y - h} C ${x + h * 0.28} ${y - h * 0.6}, ${x + h * 0.26} ${y - h * 0.1}, ${x} ${y - 4} C ${x - h * 0.26} ${y - h * 0.1}, ${x - h * 0.28} ${y - h * 0.6}, ${x} ${y - h} Z`} fill={`url(#${u}-tree)`} />
    </g>
  );
}

function Cloud({ x, y, s = 1, u, color }: { x: number; y: number; s?: number; u: string; color: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} filter={`url(#${u}-soft)`}>
      <ellipse cx={0} cy={10} rx={58} ry={14} fill={color} />
      <circle cx={-22} cy={0} r={20} fill={color} />
      <circle cx={8} cy={-8} r={26} fill={color} />
      <circle cx={36} cy={4} r={16} fill={color} />
    </g>
  );
}

/** El paisaje con el templo: `placed` piezas puestas (30 = terminado). `rig` = andamio, grúa y lo que falta marcado. */
export function TempleScene({ theme: t, placed, uid, rig = true, label }: { theme: TempleTheme; placed: number; uid: string; rig?: boolean; label: string }) {
  const u = `st-${uid}`;
  const complete = placed >= TEMPLE_PIECES;
  const next = complete ? null : PIECES[placed];
  return (
    <svg viewBox="0 0 800 420" role="img" aria-label={label} className="block h-auto w-full">
      <defs>
        <linearGradient id={`${u}-sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={t.sky[0]} />
          <stop offset="1" stopColor={t.sky[1]} />
        </linearGradient>
        <linearGradient id={`${u}-sea`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={t.sea[0]} />
          <stop offset="1" stopColor={t.sea[1]} />
        </linearGradient>
        <linearGradient id={`${u}-hill`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={t.hill[0]} />
          <stop offset="1" stopColor={t.hill[1]} />
        </linearGradient>
        <linearGradient id={`${u}-stone`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={t.stone[0]} />
          <stop offset="1" stopColor={t.stone[1]} />
        </linearGradient>
        <linearGradient id={`${u}-col`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={t.col[0]} />
          <stop offset=".55" stopColor={t.col[1]} />
          <stop offset="1" stopColor={t.col[2]} />
        </linearGradient>
        <linearGradient id={`${u}-tree`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={t.tree[0]} />
          <stop offset="1" stopColor={t.tree[1]} />
        </linearGradient>
        <radialGradient id={`${u}-sun`}>
          <stop offset="0" stopColor={t.sun} />
          <stop offset=".55" stopColor={t.sun} stopOpacity=".7" />
          <stop offset="1" stopColor={t.sun} stopOpacity="0" />
        </radialGradient>
        <filter id={`${u}-soft`} x="-20%" y="-20%" width="140%" height="160%">
          <feDropShadow dx="0" dy="4" stdDeviation="4" floodColor="#30406a" floodOpacity=".18" />
        </filter>
        <filter id={`${u}-shadow`} x="-10%" y="-10%" width="120%" height="130%">
          <feDropShadow dx="0" dy="6" stdDeviation="6" floodColor="#5a4a2c" floodOpacity=".22" />
        </filter>
      </defs>

      {/* Cielo, sol (o luna y estrellas), nubes y mar */}
      <rect width="800" height="420" fill={`url(#${u}-sky)`} />
      {t.night &&
        [
          [80, 40], [210, 90], [330, 30], [470, 70], [560, 24], [620, 90], [760, 50], [380, 110], [150, 150], [700, 130],
        ].map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r={1.8} fill="#fff" opacity=".85" />)}
      <circle cx="725" cy="150" r="70" fill={`url(#${u}-sun)`} />
      <circle cx="725" cy="150" r="28" fill={t.sun} />
      {t.night && <circle cx="737" cy="142" r="24" fill={t.sky[0]} />}
      <Cloud x={300} y={60} s={1.1} u={u} color={t.cloud} />
      <Cloud x={720} y={175} s={0.9} u={u} color={t.cloud} />
      <Cloud x={520} y={36} s={0.6} u={u} color={t.cloud} />
      {t.bolt && <path d="M470 70 l-22 44 h18 l-14 40 l38 -54 h-20 l14 -30 Z" fill="#ffd60a" stroke="#fff3b0" strokeWidth="2" strokeLinejoin="round" />}
      <rect y="250" width="800" height="100" fill={`url(#${u}-sea)`} />
      <path d="M0 262 H800" stroke="#fff" strokeOpacity=".5" strokeWidth="2" />
      {[90, 520, 700].map((x) => (
        <path key={x} d={`M${x} 290 h40`} stroke="#fff" strokeOpacity=".6" strokeWidth="3" strokeLinecap="round" />
      ))}

      {/* Acantilados por terrazas a la izquierda y un islote en el mar */}
      <g>
        <path d="M0 120 C 30 112, 70 112, 96 124 L 120 168 C 150 170, 175 176, 190 196 L 205 250 C 230 258, 240 280, 236 330 H0 Z" fill={`url(#${u}-hill)`} />
        <path d="M0 120 C 30 112, 70 112, 96 124 L 102 136 C 70 128, 30 128, 0 136 Z" fill="#fff" opacity=".45" />
        <path d="M120 168 C 150 170, 175 176, 190 196 L 192 204 C 170 188, 146 182, 118 180 Z" fill="#fff" opacity=".45" />
        <path d="M60 170 h40 v34 h-40 Z M20 220 h56 v40 h-56 Z M120 230 h44 v36 h-44 Z" fill="#fff" opacity=".3" />
        <Cypress x={40} y={124} h={70} u={u} />
        <Cypress x={74} y={120} h={54} u={u} />
        <Cypress x={150} y={176} h={60} u={u} />
      </g>
      <path d="M748 268 C 760 246, 790 244, 800 252 V270 Z" fill={t.hill[1]} />

      {/* Colina */}
      <path d="M0 360 C 120 300, 230 318, 400 322 C 560 326, 690 300, 800 340 V420 H0 Z" fill={`url(#${u}-hill)`} />
      <path d="M0 395 C 200 370, 600 372, 800 392 V420 H0 Z" fill={t.hill[1]} opacity=".6" />
      <Cypress x={110} y={352} h={120} u={u} />
      <Cypress x={150} y={346} h={88} u={u} />
      <Cypress x={670} y={340} h={110} u={u} />
      <Cypress x={712} y={350} h={80} u={u} />

      {/* Andamio de madera y grúa mientras se construye */}
      {rig && !complete && (
        <g opacity=".95">
          <rect x="180" y="200" width="5" height="132" rx="2" fill="#c49463" />
          <rect x="200" y="200" width="5" height="132" rx="2" fill="#c49463" />
          {Array.from({ length: 8 }, (_, i) => (
            <rect key={i} x="180" y={210 + i * 16} width="25" height="3.5" rx="1.5" fill="#d8ab7b" />
          ))}
          <rect x="606" y="70" width="7" height="262" rx="3" fill="#c49463" />
          <rect x="500" y="68" width="120" height="7" rx="3" fill="#c49463" />
          <g className="st-swing" style={{ transformOrigin: "520px 75px" }}>
            <line x1="520" y1="75" x2="520" y2="112" stroke="#8a6a48" strokeWidth="2" />
            <rect x="504" y="112" width="32" height="18" rx="3" fill={`url(#${u}-stone)`} stroke={t.stone[1]} />
          </g>
        </g>
      )}

      {/* El templo: las piezas puestas, la última cayendo en su sitio */}
      <g filter={`url(#${u}-shadow)`}>
        {PIECES.slice(0, placed).map((p, i) => (
          <g key={i} className={rig && i === placed - 1 && !complete ? "st-drop" : undefined}>
            {p.shape({ fill: i >= 3 && i < 21 ? `url(#${u}-col)` : `url(#${u}-stone)`, accent: t.accent })}
          </g>
        ))}
      </g>
      {/* Lo que falta, en blanco suave, y la pieza de mañana marcada */}
      {rig && !complete && (
        <g opacity=".55">
          {PIECES.slice(placed + 1).map((p, i) => (
            <g key={i}>{p.shape({ fill: "rgba(255,255,255,.18)", stroke: "rgba(255,255,255,.9)", dash: true })}</g>
          ))}
        </g>
      )}
      {rig && next && <g className="st-next">{next.shape({ fill: "rgba(255,255,255,.35)", stroke: "#e8590c", dash: true })}</g>}

      {complete && (
        <g>
          <rect x="397" y="40" width="3" height="40" fill="#8a6a48" />
          <path d="M400 42 h30 l-8 8 l8 8 h-30 Z" fill={t.accent} />
        </g>
      )}
    </svg>
  );
}

/** El templo que estás levantando ahora, con su premio. `built` = templos que ya tienes en la colección. */
export default function StreakTemple({ streak, built, giftLabel }: { streak: number; built: number; giftLabel: string }) {
  const done = Math.max(0, streak);
  // Justo al terminar uno se ve terminado; al día siguiente empieza el nuevo
  const placed = done > 0 && done % TEMPLE_PIECES === 0 ? TEMPLE_PIECES : done % TEMPLE_PIECES;
  const complete = placed === TEMPLE_PIECES;
  // El que se ve: el último terminado (si es hoy) o el siguiente de la colección
  const temple: Temple = templeAt(complete ? Math.max(0, built - 1) : built);
  const next = complete ? null : PIECES[placed];

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3 px-6 pb-4 pt-6 sm:px-8">
        <div>
          <p className="text-[13px] font-semibold uppercase tracking-[.14em] text-[#e8590c]">{complete ? "Terminado hoy" : "En obras"}</p>
          <p className="mt-1 text-[24px] font-semibold tracking-[-0.02em] text-[#1f1f1f]">{temple.name}</p>
          <p className="text-[14px] text-[#5f6368]">{temple.tagline}</p>
        </div>
        <div className="rounded-2xl bg-[#fff6ec] px-4 py-2.5 text-right ring-1 ring-[#e8590c]/15">
          <p className="text-[12px] font-semibold uppercase tracking-[.12em] text-[#e8590c]">Premio al terminarlo</p>
          <p className="mt-0.5 text-[14px] font-medium text-[#1f1f1f]">{giftLabel}</p>
        </div>
      </div>
      <TempleScene theme={temple.theme} placed={placed} uid="now" label={`${temple.name}: ${placed} de ${TEMPLE_PIECES} piezas`} />
      <div className="flex flex-wrap items-center justify-between gap-3 px-6 pb-3 pt-5 sm:px-8">
        <div>
          <p className="text-[20px] font-semibold tracking-[-0.02em] text-[#1f1f1f]">
            {complete ? `¡${temple.name} terminado!` : placed === 0 ? "El templo está por empezar" : `Pieza ${placed} de ${TEMPLE_PIECES}`}
          </p>
          <p className="mt-0.5 text-[14px] text-[#5f6368]">
            {complete
              ? `Ya está en tu colección. Mañana empiezas el ${templeAt(built).name}.`
              : next
                ? `Mañana toca: ${next.name.toLowerCase()}. Faltan ${TEMPLE_PIECES - placed} ${TEMPLE_PIECES - placed === 1 ? "día" : "días"}.`
                : ""}
          </p>
        </div>
      </div>
      <div className="mx-6 mb-6 h-[6px] overflow-hidden rounded-full bg-black/[.07] sm:mx-8">
        <div className="h-full rounded-full bg-[#e8590c]" style={{ width: `${(placed / TEMPLE_PIECES) * 100}%` }} />
      </div>
    </div>
  );
}

export { templeGiftText };
