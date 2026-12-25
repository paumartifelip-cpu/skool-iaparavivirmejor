import type { Metadata } from "next";
import Link from "next/link";
import Bola from "@/components/ui/Bola";
import { DeskSide } from "@/components/layout/DeskNav";
import { BottomTabs } from "@/components/layout/NavTabs";
import SectionName from "@/components/layout/SectionName";
import MirarGuard from "@/components/mirar/MirarGuard";
import { SearchIcon } from "@/components/ui/icons";
import { getCommunity } from "@/lib/courses/queries";
import { LUCIA } from "@/lib/mirar/datos";

export const metadata: Metadata = { title: "La escuela por dentro (muestra)", robots: { index: false } };
export const dynamic = "force-dynamic";

/**
 * La muestra pública de la escuela (va dentro de la ventana de /por-dentro). El mismo armazón que (main)/layout.tsx, con Lucía,
 * una alumna inventada, y sin sesión. Los datos, en lib/mirar/datos.ts; lo que no se puede tocar, en MirarGuard.
 */
export default async function MirarLayout({ children }: { children: React.ReactNode }) {
  const c = await getCommunity();
  const name = c.name.replace(/\s*\(.*\)$/, "");
  return (
    <div data-pc="b" className="contents">
      <MirarGuard />
      <DeskSide name={name} avatar={c.avatar} />
      <header data-site-head className="sticky top-0 z-10 border-b border-black/[.06] bg-white max-sm:border-black/[.04]">
        <div className="pc-head-row mx-auto flex h-16 max-w-[1120px] items-center gap-2 px-4 max-sm:h-14 max-sm:gap-1 sm:gap-5 sm:px-5">
          <span className="flex min-w-0 items-center max-sm:min-h-12 md:hidden">
            <SectionName fallback={name} />
          </span>
          <button type="button" data-cerrado className="hidden h-10 max-w-[420px] flex-1 items-center gap-2.5 rounded-full bg-black/[.05] px-4 text-left text-[15px] text-[#6b7080] md:flex">
            <SearchIcon className="h-5 w-5" /> Buscar en la escuela
          </button>
          <div id="head-slot" className="flex min-w-0 items-center gap-2 empty:hidden sm:hidden" />
          <span className="flex-1" />
          <div className="flex shrink-0 items-center gap-1 sm:gap-4">
            <span data-egg="coins" className="contents">
              <span className="flex items-center gap-1 rounded-full bg-[#fff1e6] px-2.5 py-1 text-[14px] font-semibold text-[#e8590c] max-sm:hidden">
                <Bola name="o-racha" size={20} className="-my-1" /> {LUCIA.streak}
              </span>
              <span className="flex items-center gap-1 rounded-full bg-[#fff6d6] px-2.5 py-1 text-[14px] font-semibold text-[#8a5a00] max-sm:hidden">
                <Bola name="o-monedas" size={18} className="-my-1" /> {LUCIA.coins}
              </span>
            </span>
            <Link href="/yo" aria-label="Más apartados" className="grid h-12 w-12 place-items-center rounded-full">
              <span className="grid h-9 w-9 place-items-center rounded-full bg-[#ff6a1a] text-[16px] font-bold !text-white">{LUCIA.name[0]}</span>
            </Link>
          </div>
        </div>
      </header>
      <BottomTabs />
      <main className="pc-main mx-auto max-w-[1120px] px-5 pb-32 pt-6 max-sm:px-4 max-sm:pb-24 md:py-10">{children}</main>
    </div>
  );
}
