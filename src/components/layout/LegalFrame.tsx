import Link from "next/link";

/**
 * Marco claro de los textos legales (Pau, 17-12-2026: «textos legales, pon el nuevo»): fondo gris claro, el logo arriba
 * y los enlaces legales abajo. La entrada, la portada y el pago siguen con ConsoleBackdrop, como Pau quiere.
 */
export default function LegalFrame({
  name,
  right,
  children,
}: {
  name: string;
  /** Ya no se usa: se acepta para no romper páginas antiguas. */
  avatar?: string | null;
  /** Ya no se usa (era cuánto se veía la pared de portadas del fondo oscuro). */
  cover?: "full" | "dim";
  right?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-[#f2f2f6] text-ink">
      <header className="flex items-center justify-between gap-4 px-6 py-5 max-sm:px-4 max-sm:py-3 sm:px-10">
        <Link href="/" className="flex min-h-12 min-w-0 items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/app/logo-192.png" alt="" className="h-10 w-10 shrink-0 rounded-[11px]" />
          <span className="truncate text-[16px] font-bold tracking-[-0.01em]">{name.replace(/\s*\(.*\)$/, "")}</span>
        </Link>
        {right && <div className="flex shrink-0 items-center gap-3">{right}</div>}
      </header>
      <div className="flex flex-1 flex-col">{children}</div>
      <footer className="flex flex-wrap justify-center gap-x-5 px-6 pb-5 text-[14px] text-[#6b7080] max-sm:px-3 max-sm:pb-2">
        {[
          ["/legal/aviso", "Aviso legal"],
          ["/legal/condiciones", "Condiciones"],
          ["/legal/privacidad", "Privacidad"],
          ["/legal/cookies", "Cookies"],
        ].map(([href, label]) => (
          <Link key={href} href={href} className="inline-flex min-h-11 items-center hover:text-ink">
            {label}
          </Link>
        ))}
      </footer>
    </div>
  );
}
