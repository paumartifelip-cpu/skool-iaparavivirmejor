import Link from "next/link";

/**
 * Entrada clara (propuesta A «Escaparate», Pau 17-12-2026).
 * Móvil: arriba las portadas de los cursos, nítidas y en diagonal, que se funden con el gris claro; debajo, el contenido.
 * Ordenador (Pau: «como estaba antes»): la pared grande con muchas portadas de fondo, bajo un velo claro;
 * `desk="side"` (portada) deja el texto a la izquierda y las portadas a la vista a la derecha; `"wide"` (pago) lo pone
 * todo a dos columnas, sin tener que bajar.
 */
export default function LightEntry({
  name,
  wall = "tall",
  desk = "side",
  fit = false,
  right,
  children,
}: {
  name: string;
  wall?: "tall" | "short";
  desk?: "side" | "wide";
  /** Que quepa en una pantalla (pago): menos aire arriba y abajo. En el ordenador, lo de la izquierda no puede llegar a la altura del nombre. */
  fit?: boolean;
  right?: React.ReactNode;
  children: React.ReactNode;
}) {
  const tall = wall === "tall";
  const side = desk === "side";
  return (
    <div className="relative flex min-h-screen flex-col overflow-clip bg-[#f2f2f6] text-[#14161f]">
      {/* Móvil: la tira de portadas de arriba (una sola imagen ligera, scripts/entrada-claro.mjs) */}
      <div aria-hidden className={`pointer-events-none relative overflow-hidden lg:hidden ${tall ? "h-[330px] sm:h-[400px]" : fit ? "h-[132px] sm:h-[200px]" : "h-[170px] sm:h-[220px]"}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/entrada-claro.webp"
          alt=""
          fetchPriority="high"
          className={`absolute left-1/2 top-1/2 max-w-none -translate-x-1/2 -rotate-[8deg] ${tall ? "-translate-y-[46%] w-[640px] sm:w-[1100px]" : "-translate-y-[40%] w-[560px] sm:w-[1000px]"}`}
        />
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(242,242,246,0)_35%,#f2f2f6_96%)]" />
      </div>
      {/* Ordenador: la pared grande con muchas portadas (scripts/entrada-portadas.mjs) y un velo claro para leer */}
      <div aria-hidden className="entry-wall pointer-events-none absolute inset-0 hidden lg:block">
        <div className="absolute inset-0 bg-[url(/entrada-portadas.webp)] bg-cover bg-center" />
        <div
          className={`absolute inset-0 ${
            side
              ? "bg-[linear-gradient(90deg,#f2f2f6_30%,rgba(242,242,246,.86)_50%,rgba(242,242,246,.1)_78%),linear-gradient(180deg,transparent_70%,#f2f2f6)]"
              : "bg-[radial-gradient(ellipse_70%_80%_at_center,rgba(242,242,246,.97)_45%,rgba(242,242,246,.72)_100%)]"
          }`}
        />
      </div>
      <header className="absolute inset-x-0 top-0 z-10 flex items-center justify-between gap-3 px-4 pt-[max(1rem,env(safe-area-inset-top))] sm:px-8 sm:pt-6">
        <Link href="/" className="flex min-w-0 items-center gap-2.5 rounded-2xl bg-white/85 py-1.5 pl-1.5 pr-3.5 shadow-[0_6px_20px_-8px_rgba(0,0,0,.25)] backdrop-blur-md">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/app/logo-192.png" alt="" className="h-9 w-9 shrink-0 rounded-[10px]" />
          <span className="truncate text-[15px] font-semibold">{name}</span>
        </Link>
        {right}
      </header>
      <div
        className={`entry-in relative z-[1] mx-auto flex w-full max-w-[560px] flex-1 flex-col px-5 ${tall ? "-mt-6" : "-mt-8"} lg:mt-0 lg:justify-center lg:px-16 ${fit ? "lg:pb-0 lg:pt-5" : "lg:pb-4 lg:pt-28"} ${
          side ? "lg:max-w-[1280px] lg:[&>*]:max-w-[540px]" : "lg:max-w-[1120px]"
        }`}
      >
        {children}
      </div>
      <footer className={`relative z-[1] flex flex-wrap justify-center gap-x-5 px-6 text-[13px] text-[#8e8e93] ${fit ? "pb-5 pt-6 lg:py-0" : "pb-5 pt-6 lg:pt-2"}`}>
        <Link href="/legal/aviso" className="inline-flex min-h-10 items-center hover:text-[#14161f]">Aviso legal</Link>
        <Link href="/legal/condiciones" className="inline-flex min-h-10 items-center hover:text-[#14161f]">Condiciones</Link>
        <Link href="/legal/privacidad" className="inline-flex min-h-10 items-center hover:text-[#14161f]">Privacidad</Link>
        <Link href="/legal/cookies" className="inline-flex min-h-10 items-center hover:text-[#14161f]">Cookies</Link>
      </footer>
    </div>
  );
}
