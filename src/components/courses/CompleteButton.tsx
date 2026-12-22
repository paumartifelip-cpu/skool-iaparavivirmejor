"use client";

import { EARN } from "@/lib/rewards/earn-rules";
import Coin from "@/components/rewards/coins/Coin";
import Link from "next/link";
import { useOptimistic, useRef, useState, useTransition } from "react";
import { toggleLessonComplete } from "@/lib/core/client-actions";
import { type UnlockResult } from "@/lib/courses/actions";
import { burst, celebrate, haptic, rain, sounds } from "@/lib/core/fx";
import { CheckCircleIcon } from "@/components/ui/icons";
import UnlockCelebration from "@/components/layout/UnlockCelebration";

/** Celebración de una lección dorada (huevo de pascua): lluvia de monedas y aviso. */
export function celebrateGolden(xp: number, setNote: (s: string | null) => void) {
  sounds.coins();
  haptic([10, 30, 10, 30, 10]);
  rain(["coin", "✨", "coin", "💛"], 50, 2800);
  setNote(`¡Lección dorada! Te ha tocado +${xp} monedas extra`);
  setTimeout(() => setNote(null), 4500);
}

/** `celebration`: la que lleva puesta de la tienda (lluvia y, a veces, grito) al completar. */
export default function CompleteButton({
  lessonId,
  done,
  celebration,
  study = false,
}: {
  /** Modo Master: solo estudio, sin monedas ni cromos. */
  study?: boolean;
  lessonId: string;
  done: boolean;
  celebration?: { rain: string[]; shout?: string } | null;
}) {
  const [optimistic, setOptimistic] = useOptimistic(done);
  const [unlocked, setUnlocked] = useState<UnlockResult>(null);
  const [floats, setFloats] = useState<number[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [certificate, setCertificate] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const btn = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button
        ref={btn}
        title={optimistic ? "Marcar como no completada" : "Marcar como completada"}
        // Mientras se guarda no se puede volver a pulsar: un doble clic marcaba y desmarcaba a la vez.
        disabled={pending}
        onClick={() =>
          start(async () => {
            setOptimistic(!optimistic);
            if (!optimistic) {
              const id = Date.now();
              if (!study) {
                setFloats((f) => [...f, id]);
                setTimeout(() => setFloats((f) => f.filter((x) => x !== id)), 1500);
              }
              if (btn.current) burst(btn.current, { colors: ["#34c759", "#30d158", "#0071e3", "#ffd60a"], count: 16, spread: 60 });
              sounds.done();
              haptic(15);
              if (!study) celebrate(celebration);
            }
            try {
              // Decimos lo que quiere (marcar o desmarcar): si otra pestaña ya lo hizo, no se deshace
              const result = await toggleLessonComplete(lessonId, !optimistic);
              if (study) {
                if (result.unlock) setCertificate(result.unlock.unlockedId);
                return;
              }
              if (result.golden) celebrateGolden(result.golden, setNote);
              if (result.unlock) setUnlocked(result.unlock);
              else if (result.reward) {
                sounds.coins();
                setNote(`¡Curso terminado! +${result.reward.packs} ${result.reward.packs === 1 ? "sobre" : "sobres"} para el juego${result.reward.coins ? ` y +${result.reward.coins} monedas` : ""}`);
                setTimeout(() => setNote(null), 5000);
              }
            } catch (e) {
              // El botón vuelve solo a su estado real; avisamos sin tirar la página.
              setError(e instanceof Error ? e.message : "No se ha podido guardar. Inténtalo otra vez.");
              setTimeout(() => setError(null), 4000);
            }
          })
        }
        className={`relative flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2.5 max-sm:min-h-[50px] max-sm:justify-center max-sm:text-[18px] text-sm font-semibold transition ${
          optimistic ? "bg-[#e7f6ec] text-[#15803d]" : "max-sm:bg-[#ff6a1a] max-sm:text-white max-sm:ring-0 bg-white text-ink shadow-[0_1px_2px_rgba(0,0,0,.06)] ring-1 ring-black/10 hover:ring-black/25"
        }`}
      >
        {floats.map((id) => (
          <span key={id} className="xp-float whitespace-nowrap rounded-full bg-[#ffcd2e] px-2.5 py-1 text-[13px] font-bold text-[#5a3b00] shadow">
            +{EARN.lesson} <Coin />
          </span>
        ))}
        <CheckCircleIcon done={optimistic} className={`h-5 w-5 ${optimistic ? "check-pop" : ""}`} />
        {optimistic ? (
          "Completada"
        ) : (
          <>
            <span className="sm:hidden">Marcar como hecha</span>
            <span className="max-sm:hidden">Completar</span>
          </>
        )}
      </button>
      {certificate && (
        <Link href={`/certificado/${certificate}`} className="toast-in fixed bottom-24 left-1/2 z-50 w-max max-w-[calc(100vw-32px)] -translate-x-1/2 rounded-full bg-ink px-5 py-3 text-[16px] font-semibold text-white shadow-lg md:bottom-6">
          Curso terminado · Ver mi certificado
        </Link>
      )}
      {(error || note) && (
        <p
          role="status"
          className={`toast-in fixed bottom-24 left-1/2 max-sm:w-max max-sm:max-w-[calc(100vw-32px)] max-sm:text-center md:bottom-6 z-50 -translate-x-1/2 rounded-full px-5 py-2.5 text-sm font-semibold shadow-lg ${
            note ? "bg-gradient-to-r from-[#f7d774] via-[#ffe9a8] to-[#e8b730] text-[#5a3d00]" : "bg-ink text-white"
          }`}
        >
          {note ?? error}
        </p>
      )}
      {unlocked && <UnlockCelebration result={unlocked} onClose={() => setUnlocked(null)} />}
    </>
  );
}
