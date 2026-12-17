"use client";

import Link from "next/link";
import { useEffect } from "react";
import Bola from "@/components/ui/Bola";

/** Si algo del juego falla, se queda en el juego (fondo oscuro) y deja reintentar sin perder nada. */
export default function JuegoError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  const digest = error instanceof Error && "digest" in error ? String((error as Error & { digest?: string }).digest ?? "") : "";
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-[520px] flex-col items-center justify-center gap-4 px-4 py-16 text-center text-white">
      <Bola name="juego" size={64} />
      <h1 className="text-[28px] font-semibold tracking-[-0.02em]">Algo no ha ido bien</h1>
      <p className="text-[16px] text-white/65">Ha sido un fallo puntual. Tu partida y tus personajes están guardados. Vuelve a intentarlo.</p>
      <div className="mt-2 flex flex-wrap justify-center gap-3">
        <button type="button" onClick={() => retry()} className="vm-white rounded-full px-6 py-3 text-[15px] font-semibold">
          Volver a intentarlo
        </button>
        <Link href="/juego" className="rounded-full bg-white/10 px-6 py-3 text-[15px] font-semibold hover:bg-white/20">
          Ir al mapa
        </Link>
      </div>
      {digest && <p className="text-[12px] text-white/40">Código del error: {digest}</p>}
    </div>
  );
}
