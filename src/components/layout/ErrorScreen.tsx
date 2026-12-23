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
    <div className="flex min-h-[50vh] items-center justify-center px-4 py-12">
      <div className="w-full max-w-[520px] rounded-[28px] bg-white p-8 text-center max-sm:rounded-[24px] max-sm:p-6">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img loading="lazy" src="/iconos/error-perdido.webp" alt="La mascota, perdida con un mapa" width={200} height={200} className="mx-auto h-[200px] w-[200px] max-sm:h-[170px] max-sm:w-[170px]" />
        <h1 className="mt-2 text-[28px] font-extrabold leading-tight tracking-[-0.02em] text-[#14161f]">Algo no ha ido bien</h1>
        <p className="mt-2 text-[17px] leading-snug text-ink-2">Ha sido un fallo puntual de nuestra parte. Vuelve a intentarlo; si sigue pasando, avísanos en la comunidad.</p>
        <div className="mt-6 flex flex-col gap-2">
          <button type="button" onClick={() => retry()} className="inline-flex min-h-[52px] w-full items-center justify-center rounded-full bg-[#ff6a1a] px-7 text-[17px] font-semibold text-white hover:bg-[#f25c0c]">
            Volver a intentarlo
          </button>
          <Link href="/inicio" className="inline-flex min-h-[52px] w-full items-center justify-center rounded-full bg-[#f2f2f6] px-7 text-[17px] font-semibold text-ink hover:bg-[#e8e8ee]">
            Ir al inicio
          </Link>
        </div>
        {digest && <p className="mt-3 text-[13px] text-[#8e8e93]">Código del error: {digest}</p>}
      </div>
    </div>
  );
}
