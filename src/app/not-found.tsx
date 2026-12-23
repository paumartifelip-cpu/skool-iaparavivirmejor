import Link from "next/link";
import LightBackdrop from "@/components/layout/LightBackdrop";
import EggOnView from "@/components/layout/EggOnView";

export const metadata = { title: "No encontrado" };

/** 404 con la estética nueva: tarjeta blanca sobre el gris, una lupa de línea fina y el botón naranja. */
export default function NotFound() {
  return (
    <main className="flex min-h-[80vh] items-center justify-center px-4 py-10">
      <LightBackdrop />
      <div className="w-full max-w-[520px] rounded-[28px] bg-white p-8 text-center max-sm:rounded-[24px] max-sm:p-6">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img loading="lazy" src="/iconos/error-perdido.webp" alt="La mascota, perdida con un mapa" width={200} height={200} className="mx-auto h-[200px] w-[200px] max-sm:h-[170px] max-sm:w-[170px]" />
        <h1 className="mt-2 text-[28px] font-extrabold leading-tight tracking-[-0.02em] text-[#14161f]">Esta página no existe</h1>
        <p className="mt-2 text-[17px] leading-snug text-ink-2">Puede que el enlace esté mal escrito o que el contenido ya no esté disponible para ti.</p>
        <Link href="/inicio" className="mt-6 inline-flex min-h-[52px] w-full items-center justify-center rounded-full bg-[#ff6a1a] px-7 text-[17px] font-semibold text-white hover:bg-[#f25c0c]">
          Ir al inicio
        </Link>
        <p className="mt-3 text-[14px] text-[#8e8e93]">Error 404</p>
      </div>
      <EggOnView code="perdido" fx={["🧭", "🗺️", "❓"]} />
    </main>
  );
}
