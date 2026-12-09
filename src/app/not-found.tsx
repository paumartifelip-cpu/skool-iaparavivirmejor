import Link from "next/link";
import LightBackdrop from "@/components/layout/LightBackdrop";
import EggOnView from "@/components/layout/EggOnView";

export const metadata = { title: "No encontrado" };

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-[80vh] max-w-[560px] flex-col items-center justify-center gap-4 px-4 text-center">
      <LightBackdrop />
      <div className="text-6xl" aria-hidden>
        🔍
      </div>
      <p className="text-[13px] font-semibold uppercase tracking-[.22em] text-[#0a84ff]">Error 404</p>
      <h1 className="-mt-2 text-[34px] font-bold tracking-[-0.03em]">Esta página no existe</h1>
      <p className="text-ink-2">Puede que el enlace esté mal escrito o que el contenido ya no esté disponible para ti.</p>
      <Link href="/community" className="ps-sel rounded-full bg-ink px-6 py-3 text-[15px] font-semibold text-white">
        Ir al inicio
      </Link>
      <EggOnView code="perdido" fx={["🧭", "🗺️", "❓"]} />
    </main>
  );
}
