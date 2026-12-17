"use client";

import { useState } from "react";
import Avatar from "@/components/ui/Avatar";
import Bola from "@/components/ui/Bola";
import { C, ClaimResult, HowButton, type PassData, prizeBola, ReadyBanner, shortPrize, useClaim, WeekChip } from "./comun";

type St = "hecho" | "listo" | "siguiente" | "cerrado";
type Node = { level: number; st: St; here: boolean; prize: PassData["levels"][number]["prize"] | null };

/** Del nivel 1 al 100, con su estado. El 1 es la salida (sin premio). */
function nodes(d: PassData): Node[] {
  const out: Node[] = [{ level: 1, st: "hecho", here: d.level === 1, prize: null }];
  for (const l of d.levels)
    out.push({
      level: l.level,
      prize: l.prize,
      here: l.level === d.level,
      st: l.state === "recogido" ? "hecho" : l.state === "listo" ? "listo" : l.level === d.level + 1 ? "siguiente" : "cerrado",
    });
  return out;
}

/**
 * Un nivel como una piedra del camino. Se distinguen por claridad y forma (no solo por color):
 * hecho = negro con ✓ · listo = naranja con regalo · siguiente = blanco con borde negro grueso · cerrado = gris claro, sin borde.
 */
function Stone({ n, size = 64, me, admin }: { n: Node; size?: number; me: PassData["me"]; admin: boolean }) {
  if (n.here)
    return (
      <span className="relative z-10 grid place-items-center rounded-full" style={{ background: "#fff", width: size + 12, height: size + 12, boxShadow: `0 0 0 5px ${C.orange}, 0 12px 26px -10px rgba(0,0,0,.45)` }}>
        <span className="rounded-full" style={{ background: "#ececf0" }}>
          <Avatar user={me} size={size} link={false} />
        </span>
        <span className="absolute -bottom-3 rounded-full px-2.5 py-0.5 text-[14px] font-black text-white" style={{ background: C.orange }}>
          Tú
        </span>
      </span>
    );
  const s: React.CSSProperties =
    n.st === "hecho"
      ? { background: C.ink, color: "#fff" }
      : n.st === "listo"
        ? { background: C.orange, color: "#fff", boxShadow: `0 0 0 5px ${C.orangeSoft}` }
        : n.st === "siguiente"
          ? { background: "#fff", color: C.ink, boxShadow: `inset 0 0 0 5px ${C.ink}` }
          : { background: C.locked, color: "#8d8d99" };
  return (
    <span className="relative z-10 grid place-items-center rounded-full font-black tabular-nums" style={{ width: size, height: size, fontSize: size * 0.36, ...s }}>
      {n.st === "hecho" ? "✓" : n.st === "listo" && !admin ? <Bola name={n.prize ? prizeBola(n.prize) : "o-sobre"} size={size * 0.7} /> : n.level}
    </span>
  );
}

/** Cabecera mínima: título y nivel. */
function Head({ d, children }: { d: PassData; children?: React.ReactNode }) {
  return (
    <div className="flex items-end justify-between gap-3">
      <h1 className="text-[30px] font-black leading-none tracking-[-0.03em]">Tu pasaporte</h1>
      {children ?? (
        <span className="rounded-full px-3.5 py-1.5 text-[17px] font-black text-white" style={{ background: C.ink }}>
          Nivel {d.level}
        </span>
      )}
    </div>
  );
}

function Bar({ pct, className = "" }: { pct: number; className?: string }) {
  return (
    <span className={`block h-3 overflow-hidden rounded-full ${className}`} style={{ background: "#e3e3ea" }}>
      <span className="block h-full rounded-full" style={{ width: `${Math.max(pct, 4)}%`, background: C.orange }} />
    </span>
  );
}

const leftTxt = (d: PassData) => (d.top ? "¡Nivel máximo!" : `Faltan ${d.left} Paúnto${d.left === 1 ? "" : "s"}`);

// ───────────────────────────── A · El camino (vertical, en zigzag) ─────────────────────────────

const ROW = 112;
const W = 340;
const OFF = [0, 64, 96, 64, 0, -64, -96, -64];

/** Pasaporte (Pau, 17-12-2026, propuesta A): el camino de niveles de arriba abajo, como en Duolingo. Tu foto marca dónde estás. */
export default function PasaporteCamino({ d }: { d: PassData }) {
  const c = useClaim();
  const all = nodes(d);
  const [more, setMore] = useState(0);
  const from = Math.max(0, d.level - 3);
  const list = all.slice(from, Math.min(all.length, d.level + 7 + more));
  const pts = list.map((n, i) => ({ x: W / 2 + OFF[(n.level - 1) % 8], y: i * ROW + ROW / 2 }));
  const curve = (a: number, b: number) =>
    pts
      .slice(a, b + 1)
      .map((p, i, arr) => (i === 0 ? `M${p.x},${p.y}` : `C${arr[i - 1].x},${arr[i - 1].y + ROW / 2} ${p.x},${p.y - ROW / 2} ${p.x},${p.y}`))
      .join(" ");
  const hereI = list.findIndex((n) => n.here);
  return (
    <div className="mx-auto max-w-[560px] space-y-4">
      <Head d={d} />
      <ReadyBanner d={d} c={c} />
      <ClaimResult {...c} />
      <div className="rounded-[28px] bg-[white] px-2 pb-6 pt-4 ring-1 ring-black/[.05]">
        <div className="pass-camino relative mx-auto" style={{ width: W, height: list.length * ROW }}>
          <svg className="absolute inset-0" width={W} height={list.length * ROW} aria-hidden>
            <path d={curve(0, list.length - 1)} fill="none" stroke="#e3e3ea" strokeWidth={14} strokeLinecap="round" strokeDasharray="2 22" />
            {hereI > 0 && <path d={curve(0, hereI)} fill="none" stroke={C.ink} strokeWidth={10} strokeLinecap="round" />}
          </svg>
          {list.map((n, i) => {
            const p = pts[i];
            const off = OFF[(n.level - 1) % 8];
            const chipLeft = off > 0 || (off === 0 && Math.floor((n.level - 1) / 4) % 2 === 1);
            const size = n.here ? 64 : n.level % 10 === 0 ? 76 : 64;
            return (
              <div key={n.level}>
                <div className="absolute -translate-x-1/2 -translate-y-1/2" style={{ left: p.x, top: p.y }}>
                  {n.st === "listo" && !d.admin ? (
                    <button type="button" disabled={c.pending} onClick={() => c.claim(n.level)} aria-label={`Recoger el premio del nivel ${n.level}`}>
                      <Stone n={n} size={size} me={d.me} admin={d.admin} />
                    </button>
                  ) : (
                    <Stone n={n} size={size} me={d.me} admin={d.admin} />
                  )}
                </div>
                {/* Al lado: el premio (o lo que te falta, en tu piedra) */}
                <div
                  className="absolute flex -translate-y-1/2 items-center gap-2"
                  style={{ top: p.y, ...(chipLeft ? { right: W - p.x + 50, flexDirection: "row-reverse" } : { left: p.x + 50 }) }}
                >
                  {n.here ? (
                    <span className={`w-[112px] ${chipLeft ? "text-right" : ""}`}>
                      <b className="block text-[17px] leading-tight">Nivel {n.level}</b>
                      <Bar pct={d.pct} className="mt-1.5 !h-2.5" />
                      <span className="mt-1 block text-[15px] leading-tight" style={{ color: C.ink2 }}>
                        {leftTxt(d)}
                      </span>
                    </span>
                  ) : n.prize ? (
                    <>
                      <Bola name={prizeBola(n.prize)} size={n.st === "siguiente" ? 46 : 38} className={n.st === "hecho" ? "opacity-40" : ""} />
                      <span
                        className={`max-w-[104px] text-[16px] leading-tight ${chipLeft ? "text-right" : ""} ${n.st === "siguiente" || n.st === "listo" ? "font-bold" : ""}`}
                        style={{ color: n.st === "hecho" || n.st === "cerrado" ? C.ink2 : C.ink }}
                      >
                        {n.st === "listo" && !d.admin ? "¡Recoger!" : shortPrize(n.prize)}
                      </span>
                    </>
                  ) : (
                    <span className="text-[16px] font-bold" style={{ color: C.ink2 }}>
                      Salida
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
        {list[list.length - 1].level < 100 && (
          <button type="button" onClick={() => setMore((m) => m + 10)} className="mx-auto mt-2 flex min-h-[48px] items-center rounded-full px-5 text-[17px] font-bold" style={{ background: C.page }}>
            Ver más niveles
          </button>
        )}
      </div>
      <HowButton how={d.how} />
      <WeekChip d={d} />
    </div>
  );
}

// ───────────────────────────── B · Anillo grande + siguiente premio ─────────────────────────────
