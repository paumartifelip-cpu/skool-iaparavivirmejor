"use client";

import Link from "next/link";
import { useEffect } from "react";

/** Pantalla amable cuando algo falla: deja reintentar sin perder la página ni la sesión. */
export default function ErrorScreen({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  const digest = error instanceof Error && "digest" in error ? String((error as Error & { digest?: string }).digest ?? "") : "";
  return (
    <div className="mx-auto flex min-h-[50vh] max-w-[520px] flex-col items-center justify-center gap-4 px-4 py-16 text-center">
      <div className="text-5xl" aria-hidden>
        🛠️
      </div>
      <h1 className="text-[32px] font-bold tracking-[-0.03em]">Algo no ha ido bien</h1>
      <p className="text-ink-2">Ha sido un fallo puntual de nuestra parte. Vuelve a intentarlo; si sigue pasando, avísanos en la comunidad.</p>
      <div className="flex flex-wrap justify-center gap-2">
        <button type="button" onClick={() => retry()} className="rounded-full bg-ink text-white px-5 py-2.5 text-sm font-semibold">
          Volver a intentarlo
        </button>
        <Link href="/community" className="rounded-full border border-line bg-white px-5 py-2.5 text-sm font-bold hover:bg-page">
          Ir al inicio
        </Link>
      </div>
      {digest && <p className="text-xs text-mute">Código del error: {digest}</p>}
    </div>
  );
}
