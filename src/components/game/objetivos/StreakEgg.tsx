import Link from "next/link";
import { EGG_COINS, EGG_DAYS, eggStage } from "@/lib/game/streak-egg";

/**
 * 13 grietas progresivas sobre la cáscara del huevo (una nueva cada día de racha del día 1 al 13).
 * Al llegar al día 14 el huevo se abre en dos mitades con luz dorada y aparece un personaje.
 */
const CRACKS = [
  "M 196 112 L 204 128 L 198 140",
  "M 204 128 L 218 134",
  "M 176 154 L 188 164 L 182 178",
  "M 224 148 L 214 162 L 222 174",
  "M 198 140 L 188 164",
  "M 188 164 L 206 172 L 214 162",
  "M 164 186 L 182 178 L 194 192",
  "M 234 182 L 222 174 L 210 190",
  "M 194 192 L 210 190 L 202 208",
  "M 184 118 L 176 136 L 186 146",
  "M 218 118 L 228 132 L 224 148",
  "M 166 206 L 184 202 L 194 192",
  "M 232 204 L 216 200 L 210 190",
];

function EggIllustration({ days, hatched }: { days: number; hatched: boolean }) {
  const glow = Math.min(1, days / EGG_DAYS);
  const wobble = !hatched && days >= 8;
  const visibleCracks = hatched ? [] : CRACKS.slice(0, Math.min(days, CRACKS.length));

  return (
    <svg
      viewBox="0 0 400 280"
      role="img"
      aria-label={hatched ? "Huevo misterioso abierto" : `Huevo misterioso: día ${days} de ${EGG_DAYS}`}
      className="mx-auto block h-auto w-full max-w-[420px]"
    >
      <defs>
        <radialGradient id="egg-aura" cx="50%" cy="54%" r="48%">
          <stop offset="0%" stopColor="#ffd43b" stopOpacity={hatched ? 0.55 : 0.14 + glow * 0.34} />
          <stop offset="60%" stopColor="#ff9f0a" stopOpacity={hatched ? 0.2 : glow * 0.14} />
          <stop offset="100%" stopColor="#fff8e6" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="egg-shell" cx="38%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#fffdf7" />
          <stop offset="55%" stopColor="#f8edd6" />
          <stop offset="100%" stopColor="#dfc79b" />
        </radialGradient>
        <linearGradient id="egg-nest" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#d9a86c" />
          <stop offset="100%" stopColor="#9c6b35" />
        </linearGradient>
        <filter id="egg-shadow" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="10" stdDeviation="8" floodColor="#6e4a1c" floodOpacity="0.18" />
        </filter>
        <filter id="crack-glow" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="2.5" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* Halo de luz detrás del huevo */}
      <circle cx="200" cy="148" r="128" fill="url(#egg-aura)" className={days >= 10 || hatched ? "egg-glow" : undefined} />

      {/* Nido cálido */}
      <g>
        <ellipse cx="200" cy="236" rx="92" ry="22" fill="#efe2c9" />
        <ellipse cx="200" cy="230" rx="78" ry="18" fill="url(#egg-nest)" />
        <path d="M 134 228 Q 168 242 200 238 Q 236 242 266 226" fill="none" stroke="#7d5224" strokeWidth="3" strokeLinecap="round" opacity="0.55" />
        <path d="M 146 220 Q 178 232 212 228 Q 238 231 256 218" fill="none" stroke="#f0c98d" strokeWidth="2.5" strokeLinecap="round" opacity="0.7" />
      </g>

      {hatched ? (
        /* Huevo abierto en dos mitades con destello dorado */
        <g filter="url(#egg-shadow)">
          {/* Luz y estrella emergiendo */}
          <path d="M 200 44 L 210 74 L 242 78 L 216 96 L 224 128 L 200 108 L 176 128 L 184 96 L 158 78 L 190 74 Z" fill="#ffd43b" stroke="#f59f00" strokeWidth="2" strokeLinejoin="round" />
          {[
            [140, 74, 4],
            [260, 70, 5],
            [126, 124, 3.5],
            [274, 122, 4],
            [200, 26, 3.5],
          ].map(([cx, cy, r], i) => (
            <circle key={i} cx={cx} cy={cy} r={r} fill="#ffbe0b" opacity="0.9" />
          ))}
          {/* Mitad inferior de la cáscara */}
          <path
            d="M 142 162 L 160 176 L 178 160 L 200 178 L 222 160 L 240 176 L 258 162 C 258 206 234 232 200 232 C 166 232 142 206 142 162 Z"
            fill="url(#egg-shell)"
            stroke="#c9ab78"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          {/* Mitad superior inclinada al lado */}
          <g transform="translate(34, -22) rotate(24 200 110)">
            <path
              d="M 154 128 C 160 88 178 66 200 66 C 222 66 240 88 246 128 L 228 118 L 208 132 L 192 116 L 172 130 Z"
              fill="url(#egg-shell)"
              stroke="#c9ab78"
              strokeWidth="2"
              strokeLinejoin="round"
            />
          </g>
        </g>
      ) : (
        /* Huevo entero con grietas progresivas */
        <g filter="url(#egg-shadow)" className={wobble ? "egg-wobble" : undefined} style={{ transformOrigin: "200px 215px" }}>
          <path
            d="M 200 58 C 242 58 264 124 260 176 C 257 212 232 232 200 232 C 168 232 143 212 140 176 C 136 124 158 58 200 58 Z"
            fill="url(#egg-shell)"
            stroke="#cfb280"
            strokeWidth="2"
          />
          {/* Manchas suaves del huevo misterioso */}
          <ellipse cx="174" cy="112" rx="14" ry="18" fill="#e6cfa4" opacity="0.45" transform="rotate(-18 174 112)" />
          <circle cx="228" cy="144" r="11" fill="#e6cfa4" opacity="0.4" />
          <circle cx="170" cy="192" r="9" fill="#dfc492" opacity="0.4" />
          <circle cx="224" cy="196" r="13" fill="#dfc492" opacity="0.35" />
          {/* Brillo especular */}
          <ellipse cx="176" cy="96" rx="9" ry="20" fill="#ffffff" opacity="0.55" transform="rotate(20 176 96)" />

          {/* Grietas (1 nueva por cada día de racha) */}
          {visibleCracks.length > 0 && (
            <g filter={days >= 8 ? "url(#crack-glow)" : undefined}>
              {/* Luz dorada saliendo desde dentro de las grietas */}
              {days >= 5 &&
                visibleCracks.map((d, i) => (
                  <path key={`g-${i}`} d={d} fill="none" stroke="#ffbe0b" strokeWidth={days >= 10 ? 5 : 3.5} strokeLinecap="round" strokeLinejoin="round" opacity={0.35 + glow * 0.5} />
                ))}
              {/* Trazo oscuro de la grieta */}
              {visibleCracks.map((d, i) => (
                <path key={`c-${i}`} d={d} fill="none" stroke="#5c4020" strokeWidth={i === visibleCracks.length - 1 ? 2.6 : 2} strokeLinecap="round" strokeLinejoin="round" />
              ))}
            </g>
          )}
        </g>
      )}
    </svg>
  );
}

/** El huevo misterioso de la racha: 1 grieta nueva cada día; al llegar a 14 días nace un personaje de Oro. */
export default function StreakEgg({ streak, hatchedCount }: { streak: number; hatchedCount: number }) {
  const done = Math.max(0, streak);
  const progress = done > 0 && done % EGG_DAYS === 0 ? EGG_DAYS : done % EGG_DAYS;
  const hatched = progress === EGG_DAYS;
  const stage = eggStage(progress);

  return (
    <div className="p-6 sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[13px] font-semibold uppercase tracking-[.14em] text-[#e8590c]">
            {hatched ? "¡Abierto hoy!" : `Huevo #${hatchedCount + 1}`}
          </p>
          <h3 className="mt-1 text-[24px] font-semibold tracking-[-0.02em] text-[#1f1f1f]">Huevo misterioso</h3>
          <p className="mt-0.5 text-[14px] text-[#5f6368]">{stage.label}</p>
        </div>
        <div className="rounded-2xl bg-[#fff6ec] px-4 py-2.5 text-right ring-1 ring-[#e8590c]/15">
          <p className="text-[12px] font-semibold uppercase tracking-[.12em] text-[#e8590c]">Al abrirse</p>
          <p className="mt-0.5 text-[14px] font-medium text-[#1f1f1f]">1 personaje de Oro + {EGG_COINS} monedas</p>
        </div>
      </div>

      <div className="my-4">
        <EggIllustration days={progress} hatched={hatched} />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[20px] font-semibold tracking-[-0.02em] text-[#1f1f1f]">
            {hatched ? "¡Un personaje ha salido del huevo!" : `Día ${progress} de ${EGG_DAYS}`}
          </p>
          <p className="mt-0.5 text-[14px] text-[#5f6368]">{stage.hint}</p>
        </div>
        {hatched && (
          <Link
            href="/juego/personajes"
            className="shrink-0 rounded-full bg-[#e8590c] px-5 py-2.5 text-[15px] font-semibold text-white transition hover:brightness-105"
          >
            Abrir mi personaje →
          </Link>
        )}
      </div>

      {/* 14 segmentos: una muesca por día de incubación */}
      <div className="mt-5 grid grid-cols-14 gap-1.5" aria-hidden>
        {Array.from({ length: EGG_DAYS }, (_, i) => (
          <span
            key={i}
            className="h-2 rounded-full transition-colors"
            style={{ background: i < progress ? "#e8590c" : "rgba(0,0,0,.08)" }}
          />
        ))}
      </div>
    </div>
  );
}
