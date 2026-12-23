"use client";

import { store } from "@/lib/core/store";
import Image from "next/image";
import { useEffect, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { vmSeen } from "@/lib/core/client-actions";
import { haptic, sounds } from "@/lib/core/fx";
import { EmojiIcon } from "@/components/ui/EmojiText";
import { useFreshGuard } from "@/lib/core/use-fresh-guard";

type Unlock = { code: string; emoji: string; title: string; text: string };
type Intro = { id: string; name: string; image: string | null; text: string | null; rarity: string; tier: string };
const noop = () => () => {};
/**
 * Lo que ya se ha cerrado en esta pestaña. La página del juego se guarda un minuto en el navegador (al volver atrás
 * sale al instante): sin esto, al volver salía otra vez «¡Eres del equipo…!» aunque ya se hubiera pulsado «¡Vamos!».
 */
const SEEN = "iavm:pantallas-vistas";
const readSeen = () => (typeof window === "undefined" ? "" : store.get(SEEN, "session") || "");
function rememberSeen(keys: string[]) {
  try {
    const all = new Set(readSeen().split("|").filter(Boolean));
    keys.forEach((k) => all.add(k));
    sessionStorage.setItem(SEEN, [...all].slice(-200).join("|"));
  } catch {}
}

/**
 * Pantallas a todo color, una detrás de otra: lo que se acaba de abrir (9.1) y cada personaje nuevo (9.3).
 * Una sola frase en cada una. Al cerrarlas, no vuelven a salir.
 */
export default function VmOverlays({ unlocks, intros }: { unlocks: Unlock[]; intros: Intro[] }) {
  const mounted = useSyncExternalStore(noop, () => true, () => false);
  const seen = useSyncExternalStore(noop, readSeen, () => "");
  const done = new Set(seen.split("|"));
  const fresh = unlocks.filter((u) => !done.has(`u:${u.code}`));
  const freshIntros = intros.filter((c) => !done.has(`c:${c.id}`));
  const items = [...fresh.map((u) => ({ kind: "u" as const, u })), ...freshIntros.map((c) => ({ kind: "c" as const, c }))];
  const [i, setI] = useState(0);
  const cur = items[i];
  // Cada pantalla, recién salida, no hace caso a los toques (un doble toque no se salta la siguiente)
  const { block } = useFreshGuard(i);
  useEffect(() => {
    if (!mounted || !cur) return;
    const t = setTimeout(() => {
      if (cur.kind === "c" && cur.c.rarity === "oro") sounds.legendary();
      else sounds.fanfare();
      haptic([20, 40, 30]);
    }, 150);
    return () => clearTimeout(t);
  }, [mounted, cur]);
  if (!mounted || !cur) return null;
  function next() {
    if (i === items.length - 1) {
      rememberSeen([...fresh.map((u) => `u:${u.code}`), ...freshIntros.map((c) => `c:${c.id}`)]);
      vmSeen(
        fresh.map((u) => u.code),
        freshIntros.map((c) => c.id),
      ).catch(() => {});
    }
    setI((x) => x + 1);
  }
  // Va directo al <body>: así ninguna animación de la página lo mueve hacia abajo
  return createPortal(
    <div data-vm-overlay className="fixed inset-0 z-[200] grid h-[100dvh] place-items-center overflow-hidden bg-[#04060c]/95 p-6 max-sm:p-4 text-white backdrop-blur-xl max-sm:bg-[#04060c] max-sm:backdrop-blur-none" role="dialog" aria-modal onClickCapture={block}>
      <div key={i} className="cr-rise max-w-[480px] text-center max-sm:w-full">
        {cur.kind === "u" ? (
          <>
            <div className="mx-auto grid h-28 w-28 place-items-center rounded-[34px] bg-white/[.08] text-[60px] ring-1 ring-white/15"><EmojiIcon emoji={cur.u.emoji} size={80} fallback="juego" /></div>
            <h2 className="max-sm:mt-5 max-sm:!text-[24px] max-sm:!font-medium mt-8 text-[38px] font-semibold leading-[1.05] tracking-[-0.03em]">{cur.u.title}</h2>
            <p className="mt-4 text-[18px] leading-relaxed text-white/70">{cur.u.text}</p>
          </>
        ) : (
          <>
            <p className="text-[13px] font-medium uppercase tracking-[.22em] text-white/50 max-sm:normal-case max-sm:tracking-normal max-sm:text-white/80">
              ¡Nuevo! · {cur.c.tier}
            </p>
            <div
              className={`relative mx-auto mt-6 aspect-[3/4] w-[240px] max-sm:mt-3 max-sm:w-[min(240px,30dvh)] overflow-hidden rounded-[28px] ring-2 ${
                cur.c.rarity === "oro" ? "ring-[#ffd60a] shadow-[0_0_80px_rgba(255,214,10,.5)]" : "ring-white/20"
              }`}
            >
              {cur.c.image && <Image src={cur.c.image} alt="" fill sizes="240px" unoptimized className="object-cover" />}
            </div>
            <h2 className="max-sm:mt-4 max-sm:!text-[22px] max-sm:!font-medium mt-6 text-[34px] font-semibold tracking-[-0.03em]">{cur.c.name}</h2>
            {cur.c.text && <p className="mt-2 text-[18px] text-white/70">{cur.c.text[0].toUpperCase() + cur.c.text.slice(1)}.</p>}
          </>
        )}
        <button
          type="button"
          onClick={next}
          autoFocus
          className="max-sm:mt-6 max-sm:min-h-[52px] max-sm:w-full max-sm:!text-[17px] mt-10 rounded-full vm-white px-10 py-4 text-[17px] font-semibold transition hover:scale-[1.03] hover:shadow-[0_0_40px_rgba(255,255,255,.35)]"
        >
          {i === items.length - 1 ? "¡Vamos!" : "Siguiente"}
        </button>
      </div>
    </div>,
    document.body,
  );
}
