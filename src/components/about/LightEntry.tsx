import Link from "next/link";

/**
 * Entrada clara (propuesta A «Escaparate», Pau 17-12-2026): arriba las portadas de los cursos, nítidas y en diagonal,
 * que se funden con el gris claro de la escuela; debajo, el contenido. Sustituye al fondo oscuro de consola en la
 * portada y en «Hazte alumno». La pared es una sola imagen ligera (scripts/entrada-claro.mjs).
 */
export default function LightEntry({ name, wall = "tall", right, children }: { name: string; wall?: "tall" | "short"; right?: React.ReactNode; children: React.ReactNode }) {
  const tall = wall === "tall";
  return (
    <div className="relative flex min-h-screen flex-col bg-[#f2f2f6] text-[#14161f]">
      <div aria-hidden className={`pointer-events-none relative overflow-hidden ${tall ? "h-[330px] sm:h-[400px]" : "h-[170px] sm:h-[220px]"}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/entrada-claro.webp"
          alt=""
          fetchPriority="high"
          className={`absolute left-1/2 top-1/2 max-w-none -translate-x-1/2 -rotate-[8deg] ${tall ? "-translate-y-[46%] w-[640px] sm:w-[1100px]" : "-translate-y-[40%] w-[560px] sm:w-[1000px]"}`}
        />
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(242,242,246,0)_35%,#f2f2f6_96%)]" />
      </div>
      <header className="absolute inset-x-0 top-0 z-10 flex items-center justify-between gap-3 px-4 pt-[max(1rem,env(safe-area-inset-top))] sm:px-8 sm:pt-6">
        <Link href="/" className="flex min-w-0 items-center gap-2.5 rounded-2xl bg-white/85 py-1.5 pl-1.5 pr-3.5 shadow-[0_6px_20px_-8px_rgba(0,0,0,.25)] backdrop-blur-md">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/app/logo-192.png" alt="" className="h-9 w-9 shrink-0 rounded-[10px]" />
          <span className="truncate text-[15px] font-semibold">{name}</span>
        </Link>
        {right}
      </header>
      <div className={`entry-in relative z-[1] mx-auto flex w-full max-w-[560px] flex-1 flex-col px-5 ${tall ? "-mt-6" : "-mt-8"}`}>{children}</div>
      <footer className="flex flex-wrap justify-center gap-x-5 px-6 pb-5 pt-6 text-[13px] text-[#8e8e93]">
        <Link href="/legal/aviso" className="inline-flex min-h-10 items-center hover:text-[#14161f]">Aviso legal</Link>
        <Link href="/legal/condiciones" className="inline-flex min-h-10 items-center hover:text-[#14161f]">Condiciones</Link>
        <Link href="/legal/privacidad" className="inline-flex min-h-10 items-center hover:text-[#14161f]">Privacidad</Link>
        <Link href="/legal/cookies" className="inline-flex min-h-10 items-center hover:text-[#14161f]">Cookies</Link>
      </footer>
    </div>
  );
}
