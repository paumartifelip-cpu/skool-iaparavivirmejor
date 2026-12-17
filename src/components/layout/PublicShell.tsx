import Link from "next/link";
import { getCommunity } from "@/lib/courses/queries";

/**
 * Marco sencillo para las páginas públicas (sin iniciar sesión).
 * `claro`: la estética nueva (fondo gris claro, logo y «Únete» naranja), para el cromo compartido.
 * El certificado sigue con el marco de siempre (Pau, 17-12-2026).
 */
export default async function PublicShell({ children, claro = false }: { children: React.ReactNode; claro?: boolean }) {
  const c = await getCommunity();
  if (claro)
    return (
      <div className="min-h-screen bg-[#f2f2f6] text-ink print:bg-white">
        <header className="print:hidden">
          <div className="mx-auto flex min-h-[72px] max-w-[1120px] items-center justify-between gap-3 px-4 sm:px-6">
            <Link href="/" className="flex min-w-0 items-center gap-2.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/app/logo-192.png" alt="" className="h-10 w-10 shrink-0 rounded-[11px]" />
              <span className="truncate text-[16px] font-bold tracking-[-0.01em]">{c.name.replace(/\s*\(.*\)$/, "")}</span>
            </Link>
            <Link href="/unete" className="inline-flex min-h-12 shrink-0 items-center rounded-full bg-[#ff6a1a] px-5 text-[16px] font-semibold text-white hover:bg-[#f25c0c]">
              Únete
            </Link>
          </div>
        </header>
        <main className="mx-auto max-w-[1120px] px-4 pb-12 pt-4 sm:px-6 sm:pt-8">{children}</main>
      </div>
    );
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-10 border-b border-black/[.06] bg-white/75 backdrop-blur-xl print:hidden">
        <div className="mx-auto flex h-16 max-w-[1120px] items-center justify-between px-4">
          <Link href="/" className="flex items-center gap-2.5">
            {c.avatar && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={c.avatar} alt="" className="h-9 w-9 rounded-lg object-cover" />
            )}
            <span className="text-[16px] font-semibold tracking-[-0.01em]">{c.name}</span>
          </Link>
          <Link href="/unete" className="rounded-full bg-ink text-white px-4 py-2 text-sm font-semibold">
            Únete
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-[1120px] px-4 py-10">{children}</main>
    </div>
  );
}
