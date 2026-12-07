import Link from "next/link";
import { getCommunity } from "@/lib/courses/queries";

/** Marco sencillo para las páginas públicas (sin iniciar sesión). */
export default async function PublicShell({ children }: { children: React.ReactNode }) {
  const c = await getCommunity();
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
