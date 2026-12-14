import Link from "next/link";
import Clock from "@/components/layout/Clock";

/**
 * Fondo de consola para lo que se ve sin entrar (portada y login): noche azul con luces que se mueven,
 * la imagen de la comunidad a la derecha fundida con el fondo, y arriba el logo y la hora.
 */
export default function ConsoleBackdrop({
  name,
  avatar,
  art,
  right,
  children,
}: {
  name: string;
  avatar: string | null;
  art?: string | null;
  right?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="game-dark relative flex min-h-screen flex-col overflow-hidden bg-[#070a17]">
      {art && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={art}
          alt=""
          className="pointer-events-none absolute right-0 top-0 h-[62vh] w-full object-cover opacity-70 [mask-image:linear-gradient(180deg,#000_35%,transparent)] md:h-full md:w-[62%] md:[mask-image:linear-gradient(90deg,transparent,#000_45%),linear-gradient(180deg,#000_60%,transparent)] md:[mask-composite:intersect]"
        />
      )}
      <span aria-hidden className="login-glow pointer-events-none absolute -left-[15%] -top-[25%] h-[75vh] w-[70vw] rounded-full bg-[radial-gradient(closest-side,rgba(0,112,209,.55),transparent)] blur-3xl" />
      <span aria-hidden className="login-glow2 pointer-events-none absolute -bottom-[35%] -right-[20%] h-[80vh] w-[75vw] rounded-full bg-[radial-gradient(closest-side,rgba(123,47,247,.4),transparent)] blur-3xl" />
      <span aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(rgba(255,255,255,.06)_1px,transparent_1px)] [background-size:28px_28px] [mask-image:linear-gradient(180deg,#000,transparent_70%)]" />

      <header className="relative z-10 flex items-center justify-between gap-4 px-6 py-5 sm:px-10 sm:py-7">
        <Link href="/" className="flex min-w-0 items-center gap-3">
          {avatar && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={avatar} alt="" className="h-10 w-10 shrink-0 rounded-xl object-cover ring-1 ring-white/15" />
          )}
          <span className="truncate text-[16px] font-semibold text-white/85">{name}</span>
        </Link>
        <div className="flex shrink-0 items-center gap-5">
          {right}
          <Clock />
        </div>
      </header>
      <div className="relative z-10 flex flex-1 flex-col">{children}</div>
      <footer className="relative z-10 flex flex-wrap justify-center gap-x-5 gap-y-1 px-6 pb-5 text-[12px] text-white/40">
        <Link href="/legal/aviso" className="hover:text-white/80">Aviso legal</Link>
        <Link href="/legal/condiciones" className="hover:text-white/80">Condiciones</Link>
        <Link href="/legal/privacidad" className="hover:text-white/80">Privacidad</Link>
        <Link href="/legal/cookies" className="hover:text-white/80">Cookies</Link>
      </footer>
    </div>
  );
}
