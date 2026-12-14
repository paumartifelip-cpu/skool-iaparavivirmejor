import Link from "next/link";
import Clock from "@/components/layout/Clock";
import EntrySounds from "@/components/about/EntrySounds";

/**
 * Fondo de consola para lo que se ve sin entrar (portada, login, pago): una pared con las portadas de
 * los cursos, girada y medio difuminada, oscurecida para que el texto se lea; luces azules encima y,
 * arriba, el logo de la escuela y la hora. Sin fotos de nadie.
 * `cover="full"` (portada) deja ver más las portadas; `"dim"` (formularios) las apaga para no distraer.
 */
export default function ConsoleBackdrop({
  name,
  cover = "dim",
  right,
  children,
}: {
  name: string;
  /** Ya no se usa (antes era la foto de perfil): se acepta para no romper páginas antiguas. */
  avatar?: string | null;
  cover?: "full" | "dim";
  right?: React.ReactNode;
  children: React.ReactNode;
}) {
  const full = cover === "full";
  return (
    <div className="game-dark relative flex min-h-screen flex-col overflow-hidden bg-[#070a17]">
      <EntrySounds />
      {/* Pared de portadas (una sola imagen ligera, generada con scripts/entrada-portadas.mjs) */}
      <div aria-hidden className="entry-wall pointer-events-none absolute inset-0">
        <div
          className={`absolute inset-0 bg-[url(/entrada-portadas.webp)] bg-cover bg-center ${full ? "opacity-60" : "opacity-[.28]"}`}
        />
        {/* Oscurece: más a la izquierda (donde va el texto) y abajo */}
        <div
          className={
            full
              ? "absolute inset-0 bg-[linear-gradient(180deg,rgba(7,10,23,.35)_0%,rgba(7,10,23,.78)_32%,rgba(7,10,23,.9)_60%,#070a17_90%)] md:bg-[linear-gradient(90deg,#070a17_8%,rgba(7,10,23,.82)_42%,rgba(7,10,23,.35)_100%),linear-gradient(180deg,transparent_60%,#070a17)]"
              : "absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(7,10,23,.72),rgba(7,10,23,.92)_70%)]"
          }
        />
      </div>
      <span aria-hidden className="login-glow pointer-events-none absolute -left-[15%] -top-[25%] h-[75vh] w-[70vw] rounded-full bg-[radial-gradient(closest-side,rgba(0,112,209,.45),transparent)] blur-3xl" />
      <span aria-hidden className="login-glow2 pointer-events-none absolute -bottom-[35%] -right-[20%] h-[80vh] w-[75vw] rounded-full bg-[radial-gradient(closest-side,rgba(123,47,247,.32),transparent)] blur-3xl" />

      <header className="relative z-10 flex items-center justify-between gap-4 px-6 py-5 sm:px-10 sm:py-7">
        <Link href="/" className="flex min-w-0 items-center gap-3">
          <span
            aria-hidden
            className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[linear-gradient(150deg,#2b8cff,#0a4fd6_55%,#6a2bf0)] text-[15px] font-bold tracking-[-0.04em] text-white shadow-[0_6px_20px_-6px_rgba(10,114,239,.8)] ring-1 ring-white/20"
          >
            IA
          </span>
          <span className="truncate text-[16px] font-semibold text-white/85">{name}</span>
        </Link>
        <div className="flex shrink-0 items-center gap-5">
          {right}
          <Clock />
        </div>
      </header>
      <div className="entry-in relative z-10 flex flex-1 flex-col">{children}</div>
      <footer className="relative z-10 flex flex-wrap justify-center gap-x-5 gap-y-1 px-6 pb-5 text-[12px] text-white/40">
        <Link href="/legal/aviso" className="hover:text-white/80">Aviso legal</Link>
        <Link href="/legal/condiciones" className="hover:text-white/80">Condiciones</Link>
        <Link href="/legal/privacidad" className="hover:text-white/80">Privacidad</Link>
        <Link href="/legal/cookies" className="hover:text-white/80">Cookies</Link>
      </footer>
    </div>
  );
}
