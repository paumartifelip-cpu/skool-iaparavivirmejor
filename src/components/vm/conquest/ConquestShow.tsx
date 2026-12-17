"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { haptic, sounds } from "@/lib/core/fx";
import { conquestCaption, conquestTheme } from "@/lib/game/conquest-themes";
import { TEAMS, type TeamId } from "@/lib/game/vm-rules";
import WORLD_DATA from "@/lib/game/world-data.json";
import type { Country } from "@/lib/game/world-rules";
import { ICONS, PIN } from "./icons";
import { countryShape } from "./shape";
import s from "./ConquestShow.module.css";

const WORLD = WORLD_DATA as Country[];
/** Cuándo termina la animación (ms): a partir de aquí, tocar cierra. */
const END = 3300;
const noop = () => () => {};

/**
 * La celebración al conquistar un país: unos 3 segundos de «motion graphics» con los colores de su bandera,
 * su silueta que se rellena con el color de tu equipo, una banderita que se clava, sus dibujos típicos
 * y el nombre en grande letra a letra. Tocar durante la animación la salta al final; tocar después, cierra.
 */
export default function ConquestShow({ country, team, onDone }: { country: string; team?: TeamId | null; onDone: () => void }) {
  const c = WORLD.find((x) => x.id === country);
  const name = c?.name ?? country;
  const theme = conquestTheme(country, c?.c ?? "EU");
  const shape = useMemo(() => {
    const x = WORLD.find((w) => w.id === country);
    return x ? countryShape(x) : null;
  }, [country]);
  const t = team ? TEAMS[team] : null;
  const teamColor = t?.color ?? "#ffffff";
  const [done, setDone] = useState(false);
  const born = useRef(0);
  const closing = useRef(false);
  // Va sobre document.body: solo en el navegador
  const mounted = useSyncExternalStore(noop, () => true, () => false);

  useEffect(() => {
    born.current = performance.now();
    const ids: ReturnType<typeof setTimeout>[] = [];
    const at = (ms: number, f: () => void) => ids.push(setTimeout(f, ms));
    sounds.riser(1.2);
    at(1350, () => {
      sounds.impact();
      haptic([30, 40, 60]);
    });
    at(1600, sounds.fanfare);
    at(2150, sounds.shimmer);
    at(END, () => setDone(true));
    return () => ids.forEach(clearTimeout);
  }, []);

  function tap() {
    const age = performance.now() - born.current;
    if (age < 450 || closing.current) return; // un toque que venía de antes no lo salta
    if (!done) return setDone(true);
    closing.current = true;
    onDone();
  }

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape" || e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        tap();
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });

  const pal = theme.palette;
  const vars = {
    "--c1": pal[0],
    "--c2": pal[1] ?? pal[0],
    "--c3": pal[2] ?? pal[1] ?? pal[0],
    "--team": teamColor,
  } as CSSProperties;
  // Nombre: letra a letra, sin partir palabras; los nombres largos, algo más pequeños
  const words = name.split(" ");
  const size = name.length > 18 ? s.nameLong : name.length > 10 ? s.nameMid : "";
  let li = 0;
  const icons = theme.icons.slice(0, 3);
  if (!mounted) return null;

  return createPortal(
    <div className={`${s.root} ${done ? s.done : ""}`} style={vars} role="dialog" aria-modal aria-label={conquestCaption(name)} onClick={tap}>
      <div className={s.bg} />
      <div className={s.rays} />
      <div className={s.wipe} aria-hidden>
        {[pal[0], pal[1] ?? pal[0], pal[2] ?? pal[0]].map((col, i) => (
          <span key={i} style={{ background: col, animationDelay: `${i * 90}ms` }} />
        ))}
      </div>
      {/* Los colores de la bandera se quedan en dos esquinas, como un marco */}
      {["tl", "br"].map((k) => (
        <div key={k} className={`${s.bands} ${k === "tl" ? s.tl : s.br}`} aria-hidden>
          {[pal[0], pal[1] ?? pal[0], pal[2] ?? pal[0]].map((col, i) => (
            <span key={i} style={{ background: col, animationDelay: `${780 + i * 70}ms` }} />
          ))}
        </div>
      ))}
      <div className={s.sparkles} aria-hidden>
        {Array.from({ length: 12 }, (_, i) => (
          <span key={i} style={{ left: `${(i * 37 + 9) % 92}%`, top: `${(i * 53 + 7) % 80}%`, animationDelay: `${1500 + (i % 6) * 260}ms`, background: i % 3 === 0 ? "var(--team)" : "#fff" }} />
        ))}
      </div>

      <div className={s.stage}>
        <div className={s.map}>
          <svg viewBox="0 0 200 200" aria-hidden>
            <circle className={s.ring} cx={shape?.pin[0] ?? 100} cy={shape?.pin[1] ?? 100} r="40" />
            {shape ? (
              <>
                <path className={s.fill} d={shape.d} />
                <path className={s.outline} d={shape.d} pathLength={1} />
              </>
            ) : (
              <>
                <path className={s.fill} d={PIN} />
                <path className={s.outline} d={PIN} pathLength={1} />
              </>
            )}
            <g className={s.pin} style={{ transformOrigin: `${shape?.pin[0] ?? 100}px ${shape?.pin[1] ?? 76}px` }}>
              <g transform={`translate(${shape?.pin[0] ?? 100} ${shape?.pin[1] ?? 76})`}>
                <ellipse cx="0" cy="0" rx="7" ry="2.6" fill="rgba(0,0,0,.45)" />
                <path d="M0 0V-44" stroke="#fff" strokeWidth="3.2" strokeLinecap="round" />
                <path d="M1.5 -44H30L22 -35L30 -26H1.5Z" fill="var(--team)" stroke="#0b0e16" strokeWidth="2" strokeLinejoin="round" />
              </g>
            </g>
          </svg>
        </div>

        <div className={s.icons} aria-hidden>
          {icons.map((id, i) => (
            <span key={id} className={s.disc} style={{ animationDelay: `${1050 + i * 160}ms` }}>
              <svg viewBox="0 0 100 100">
                {ICONS[id].map((d, k) => (
                  <path key={k} d={d} pathLength={1} style={{ animationDelay: `${1150 + i * 160 + k * 70}ms` }} />
                ))}
              </svg>
            </span>
          ))}
        </div>

        <h2 className={`${s.name} ${size}`}>
          {words.map((w, wi) => (
            <span key={wi} className={s.word}>
              {[...w].map((ch, k) => (
                <span key={k} className={s.ch} style={{ animationDelay: `${1450 + li++ * 45}ms` }}>
                  {ch}
                </span>
              ))}
            </span>
          ))}
        </h2>

        <div className={s.ribbon} aria-hidden>
          {pal.map((col, i) => (
            <span key={i} style={{ background: col }} />
          ))}
        </div>

        <p className={s.caption}>{conquestCaption(name)}</p>
        {t && (
          <p className={s.team}>
            <span className={s.dot} />
            Equipo {t.name}
          </p>
        )}
        <button type="button" className={s.next} onClick={(e) => (e.stopPropagation(), tap())}>
          {done ? "Seguir" : "Saltar"}
        </button>
      </div>
    </div>,
    document.body,
  );
}
