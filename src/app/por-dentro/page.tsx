import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "La escuela por dentro", description: "Pasea por la escuela sin apuntarte: los cursos, el juego, el álbum y la comunidad." };

/**
 * «Ver la escuela por dentro» (Pau, 25-12-2026): la escuela dentro de una ventana con marco, para que se note que es una muestra y
 * no la escuela. Se pasea por todo, pero no se puede hacer nada (src/app/mirar).
 */
export default function PorDentroPage() {
  return (
    <div className="fixed inset-0 flex flex-col bg-[#f7d150] text-[#2b1f00]">
      <header className="flex shrink-0 items-center gap-3 px-3 pb-2.5 pt-[max(.625rem,env(safe-area-inset-top))] sm:gap-5 sm:px-6 sm:py-4">
        <Link href="/unete" aria-label="Salir de la muestra" className="flex h-12 shrink-0 items-center justify-center gap-2 rounded-full bg-[#2b1f00] text-[17px] font-semibold text-white max-sm:w-12 sm:px-5">
          <span aria-hidden className="-mt-0.5 text-[26px] leading-none">‹</span>
          <span className="max-sm:hidden">Salir</span>
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="text-[19px] font-extrabold leading-tight tracking-[-0.01em] sm:text-[24px]">La escuela por dentro</h1>
          <p className="text-[15px] leading-snug sm:text-[17px]">
            Muestra: mira lo que quieras.<span className="max-lg:hidden"> La gente y los mensajes son inventados.</span>
          </p>
        </div>
        <Link href="/apuntate" className="hidden h-12 shrink-0 items-center rounded-full bg-[#14161f] px-7 text-[17px] font-bold text-white hover:bg-black sm:inline-flex">
          Quiero unirme
        </Link>
      </header>
      <div className="relative mx-2.5 min-h-0 flex-1 overflow-hidden rounded-[26px] border-[5px] border-[#2b1f00] bg-[#f2f2f6] sm:mx-6 sm:mb-6 sm:rounded-[30px] sm:border-[7px]">
        <p className="absolute inset-0 grid place-items-center text-[17px] font-semibold text-[#6b7080]">Abriendo la escuela…</p>
        <iframe src="/mirar/inicio" title="Muestra de la escuela por dentro" className="absolute inset-0 h-full w-full" />
      </div>
      <div className="shrink-0 px-2.5 pb-[max(.625rem,env(safe-area-inset-bottom))] pt-2.5 sm:hidden">
        <Link href="/apuntate" className="flex min-h-[52px] items-center justify-center rounded-full bg-[#14161f] text-[18px] font-bold text-white">
          Quiero unirme
        </Link>
      </div>
    </div>
  );
}
