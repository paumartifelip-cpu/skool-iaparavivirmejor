"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import Bola, { type BolaName } from "@/components/ui/Bola";
import EmojiText from "@/components/ui/EmojiText";
import Modal from "@/components/ui/Modal";
import { claimLevel } from "@/lib/core/client-actions";
import { fireworks, sounds } from "@/lib/core/fx";
import type { LevelPrize } from "@/lib/game/vm-rules";

export type PassLevel = { level: number; prize: LevelPrize; state: "recogido" | "listo" | "cerrado" };
export type HowRow = { icon: BolaName; what: string; n: number };
export type PassData = {
  levels: PassLevel[];
  level: number;
  top: boolean;
  pct: number;
  left: number;
  ready: number;
  admin: boolean;
  week: number;
  weekDays: number;
  weekDone: boolean;
  weekXp: number;
  how: HowRow[];
  me: { name: string; avatar: string | null; frame?: string | null };
};

/** Colores del pasaporte claro. Hecho / ahora / cerrado se distinguen por claridad y forma, no solo por el tono (Pau es daltónico). */
export const C = {
  ink: "#14161f",
  ink2: "#5f6370",
  line: "rgba(0,0,0,.08)",
  page: "#f2f2f6",
  orange: "#ff6a1a",
  orangeSoft: "#fff0e6",
  locked: "#e6e6ec",
};

/** Cada premio con su objeto. */
export const PRIZE_BOLA: Record<string, BolaName> = { "🪙": "o-monedas", "💰": "o-cofre", "🎁": "o-sobre", "✨": "o-sobre-oro", "🛡️": "o-escudo", "🖼️": "o-sobre-oro", "👑": "o-trofeo" };
export const prizeBola = (p: LevelPrize): BolaName => PRIZE_BOLA[p.emoji] ?? "o-sobre";

/** El premio en dos o tres palabras («22 monedas», «1 sobre», «Marco nuevo»). */
export function shortPrize(p: LevelPrize) {
  if (p.frame) return "Marco nuevo";
  if (p.gold) return p.gold === 1 ? "Sobre dorado" : `${p.gold} sobres dorados`;
  if (p.packs) return p.packs === 1 ? "1 sobre" : `${p.packs} sobres`;
  if (p.protector) return "Protector de racha";
  return `${p.coins ?? 0} monedas`;
}

export const two = (n: number) => String(n).padStart(2, "0");

/** Recoger premios (uno o todos), con sus monedas, fuegos y el resumen de lo que te llevas. */
export function useClaim() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [got, setGot] = useState<string[] | null>(null);
  const [error, setError] = useState("");
  function claim(which: number | "todos") {
    setError("");
    start(async () => {
      try {
        const r = await claimLevel(which);
        sounds.coins();
        fireworks(r.got.length > 1 ? 4 : 2);
        setGot(r.got);
        router.refresh();
      } catch (e) {
        sounds.wrong();
        setError(e instanceof Error ? e.message : "No se ha podido recoger.");
      }
    });
  }
  return { pending, got, error, claim, close: () => setGot(null) };
}

/** Lo que te has llevado al recoger, y el error si lo hay. */
export function ClaimResult({ got, error, close }: { got: string[] | null; error: string; close: () => void }) {
  return (
    <>
      {got && (
        <Modal title="¡Recogido!" onClose={close}>
          <ul className="space-y-2 text-[17px]">
            {got.map((g) => (
              <li key={g} className="rounded-[18px] px-4 py-3" style={{ background: C.page }}>
                <EmojiText text={g} size={22} />
              </li>
            ))}
          </ul>
          <p className="mt-3 text-[16px]" style={{ color: C.ink2 }}>
            Los sobres te esperan en Mis personajes.
          </p>
          <button type="button" onClick={close} className="mt-4 min-h-[52px] w-full rounded-full text-[18px] font-bold text-white" style={{ background: C.ink }}>
            Seguir
          </button>
        </Modal>
      )}
      {error && <p className="text-[16px] text-[#b3261e]">{error}</p>}
    </>
  );
}

/** «Cómo se ganan Paúntos»: un botón que abre la hoja con la lista. */
export function HowButton({ how, variant = "card", className = "", short }: { how: HowRow[]; variant?: "card" | "pill" | "row"; className?: string; short?: string }) {
  const [open, setOpen] = useState(false);
  const label = "Cómo se ganan Paúntos";
  return (
    <>
      {variant === "card" ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className={`flex min-h-[64px] w-full items-center gap-3 rounded-[24px] bg-[white] px-4 text-left text-[18px] font-bold shadow-[0_1px_0_rgba(0,0,0,.04)] ring-1 ring-black/[.06] active:scale-[.99] ${className}`}
        >
          <Bola name="o-pauntos" size={40} />
          <span className="flex-1">{label}</span>
          <span className="text-[26px] font-light" style={{ color: C.ink2 }} aria-hidden>
            ›
          </span>
        </button>
      ) : variant === "pill" ? (
        <button type="button" onClick={() => setOpen(true)} className={`flex min-h-[48px] items-center gap-2 rounded-full bg-[white] px-4 text-[16px] font-bold ring-1 ring-black/10 ${className}`}>
          <Bola name="o-pauntos" size={26} />
          {short ?? label}
        </button>
      ) : (
        <button type="button" onClick={() => setOpen(true)} className={`flex min-h-[60px] w-full items-center gap-3 px-4 text-left text-[17px] ${className}`}>
          <Bola name="o-pauntos" size={34} />
          <span className="flex-1">{label}</span>
          <span className="text-[24px] font-light" style={{ color: C.ink2 }} aria-hidden>
            ›
          </span>
        </button>
      )}
      {open && (
        <Modal title={label} onClose={() => setOpen(false)}>
          <ul className="overflow-hidden rounded-[22px] ring-1 ring-black/[.07]">
            {how.map((h) => (
              <li key={h.what} className="flex items-center gap-3 bg-[white] px-4 py-3 [&+&]:border-t [&+&]:border-black/[.07]">
                <Bola name={h.icon} size={36} className="shrink-0" />
                <span className="flex-1 text-[17px] leading-snug">{h.what}</span>
                <b className="shrink-0 text-[18px] font-black tabular-nums">+{h.n}</b>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-[16px] leading-snug" style={{ color: C.ink2 }}>
            Tu nivel nunca baja: lo que ganas es tuyo para siempre.
          </p>
        </Modal>
      )}
    </>
  );
}

/** La semana activa, en pequeño: tres puntos (hecho = negro con ✓, por hacer = hueco) y el sobre que da. */
export function WeekChip({ d, className = "" }: { d: PassData; className?: string }) {
  if (d.admin) return null;
  return (
    <Link href="/classroom" className={`flex min-h-[56px] items-center gap-3 rounded-[22px] bg-[white] px-4 ring-1 ring-black/[.06] ${className}`}>
      <span className="flex gap-1.5" aria-hidden>
        {Array.from({ length: d.weekDays }, (_, i) => (
          <span
            key={i}
            className="grid h-7 w-7 place-items-center rounded-full text-[14px] font-black"
            style={i < d.week ? { background: C.ink, color: "#fff" } : { boxShadow: `inset 0 0 0 2px #c9c9d2`, background: "#fff" }}
          >
            {i < d.week ? "✓" : ""}
          </span>
        ))}
      </span>
      <span className="flex-1 text-[16px] leading-tight">
        {d.weekDone ? (
          <b>¡Semana conseguida!</b>
        ) : (
          <>
            <b className="block">Semana activa</b>
            <span className="text-[15px]" style={{ color: C.ink2 }}>
              {d.week} de {d.weekDays} días
            </span>
          </>
        )}
      </span>
      <Bola name="o-sobre" size={32} />
    </Link>
  );
}

/** El aviso grande de premio por recoger (lo primero que se ve si hay alguno). */
export function ReadyBanner({ d, c, className = "" }: { d: PassData; c: ReturnType<typeof useClaim>; className?: string }) {
  const first = d.levels.find((l) => l.state === "listo");
  if (!first || d.admin) return null;
  return (
    <div className={`flex items-center gap-3 rounded-[26px] p-3 pl-4 text-white ${className}`} style={{ background: C.ink }}>
      <Bola name={prizeBola(first.prize)} size={56} className="shrink-0 animate-[pp-bote_1.6s_ease-in-out_infinite]" />
      <div className="min-w-0 flex-1">
        <p className="text-[18px] font-bold leading-tight">{d.ready === 1 ? "¡Premio listo!" : `¡${d.ready} premios listos!`}</p>
        <p className="truncate text-[15px] text-white/70">{d.ready === 1 ? shortPrize(first.prize) : "Tócalo para quedártelos"}</p>
      </div>
      <button
        type="button"
        disabled={c.pending}
        onClick={() => c.claim("todos")}
        className="min-h-[52px] shrink-0 rounded-full px-5 text-[17px] font-bold text-white disabled:opacity-60"
        style={{ background: C.orange }}
      >
        {c.pending ? "…" : "Recoger"}
      </button>
    </div>
  );
}
