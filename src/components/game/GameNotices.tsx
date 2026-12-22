"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { lazy, Suspense, useEffect, useState, useSyncExternalStore } from "react";
import Modal from "@/components/ui/Modal";
import { ackNotices } from "@/lib/core/client-actions";
import { fireworks, haptic, sounds } from "@/lib/core/fx";
import { EmojiIcon } from "@/components/ui/EmojiText";
import { isTeam } from "@/lib/game/vm-rules";

// La celebración de un país conquistado (con el mapa del mundo dentro): solo se descarga cuando hace falta
const ConquestShow = lazy(() => import("@/components/vm/conquest/ConquestShow"));

/** «win:JP:azul:1712…:usuario» (los avisos antiguos no llevan el equipo: «win:JP:1712…:usuario»). */
function conquest(code: string) {
  const [kind, country, team] = code.split(":");
  if (kind !== "win" || !country) return null;
  return { country, team: isTeam(team) ? team : null };
}

type Notice = { code: string; emoji: string; title: string; text: string; href: string | null };
const noop = () => () => {};

/** Avisos del juego, uno detrás de otro: «🔓 ¡Nuevo! …» cuando se desbloquea algo y el regalo de bienvenida. */
export default function GameNotices({ items }: { items: Notice[] }) {
  const [i, setI] = useState(0);
  const mounted = useSyncExternalStore(noop, () => true, () => false);
  // Dentro de una lección no se interrumpe: los avisos esperan a que salga a otra página (no se marcan como vistos).
  const path = usePathname();
  const inLesson = path.startsWith("/classroom/") || path.startsWith("/ver/");
  const current = inLesson ? undefined : items[i];
  const won = current ? conquest(current.code) : null;
  useEffect(() => {
    if (!mounted || !current || current.code.startsWith("pass:down:") || current.code.startsWith("win:")) return;
    const t = setTimeout(() => {
      sounds.fanfare();
      haptic([20, 40, 30]);
      fireworks(3);
    }, 200);
    return () => clearTimeout(t);
  }, [mounted, current]);
  if (!mounted || !current) return null;
  const last = i === items.length - 1;
  // Malas noticias (bajar de nivel): sin «¡Hola!» ni «¡Genial!»
  const bad = current.code.startsWith("pass:down:");
  function next() {
    if (last) ackNotices().catch(() => {});
    setI((x) => x + 1);
  }
  // Un país conquistado: su celebración a pantalla completa en vez de la ventanita
  if (won)
    return (
      <Suspense fallback={null}>
        <ConquestShow key={current.code} country={won.country} team={won.team} onDone={next} />
      </Suspense>
    );
  return (
    <Modal title={current.emoji === "🔓" ? "¡Desbloqueado!" : bad ? "Ojo" : "¡Hola!"} onClose={next} guardKey={current.code}>
      <div className="text-center">
        <div className="cr-appear mx-auto grid h-24 w-24 place-items-center rounded-[28px] bg-[linear-gradient(135deg,#2a1a6b,#6d4aff)] text-[48px] shadow-[0_12px_40px_rgba(109,74,255,.45)]">
          <EmojiIcon emoji={current.emoji} size={64} fallback="juego" />
        </div>
        <h3 className="mt-4 text-[24px] font-extrabold">{current.title}</h3>
        <p className="mx-auto mt-2 max-w-[360px] text-[16px] text-ink-2">{current.text}</p>
        <div className="mt-6 flex justify-center gap-2 max-sm:flex-col">
          {current.href && (
            <Link
              href={current.href}
              replace
              onClick={next}
              className="rounded-full bg-[#6d4aff] px-5 py-2.5 text-[15px] max-sm:flex max-sm:min-h-12 max-sm:items-center max-sm:justify-center max-sm:!text-[17px] font-bold text-white hover:brightness-110"
            >
              Ver ahora
            </Link>
          )}
          <button onClick={next} className="rounded-full border border-line px-5 py-2.5 text-[15px] max-sm:min-h-12 max-sm:!text-[17px] font-semibold hover:bg-page">
            {last ? (bad ? "Entendido" : "¡Genial!") : `Siguiente (${items.length - i - 1})`}
          </button>
        </div>
      </div>
    </Modal>
  );
}
