import type { Metadata } from "next";
import Link from "next/link";
import ConsoleBackdrop from "@/components/about/ConsoleBackdrop";
import { peekLoginLink } from "@/lib/auth/login-link";
import { getCommunity } from "@/lib/courses/queries";
import EnterForm from "./EnterForm";

export const metadata: Metadata = { title: "Entrar", robots: { index: false, follow: false } };

/**
 * El enlace para entrar que Pau manda por WhatsApp. Abrirlo no gasta nada (WhatsApp lo abre solo para la vista
 * previa): se gasta al pulsar «Entrar».
 */
export default async function LoginLinkPage({ params }: PageProps<"/acceso/[token]">) {
  const { token } = await params;
  const [c, who] = await Promise.all([getCommunity(), peekLoginLink(token)]);
  return (
    <ConsoleBackdrop name={c.name} avatar={c.avatar}>
      <main className="flex flex-1 items-center justify-center px-5 pb-20">
        {who ? (
          <EnterForm token={token} name={who.name} />
        ) : (
          <div className="mx-auto flex w-full max-w-[420px] flex-col items-center text-center">
            <span className="grid h-20 w-20 place-items-center rounded-full bg-white/[.08] text-[38px] ring-1 ring-white/15">🔒</span>
            <h1 className="mt-6 text-[30px] font-semibold tracking-[-0.02em]">Este enlace ya no vale</h1>
            <p className="mt-3 text-[17px] leading-snug text-white/70">
              Cada enlace sirve una sola vez y dura 48 horas. En la entrada, pulsa «¿Has olvidado tu contraseña?» y te llega uno nuevo al correo.
            </p>
            <Link href="/login" className="ps-sel ps-big mt-8 w-full rounded-full bg-[rgb(255,255,255)] py-4 text-[17px] font-semibold text-[#0a0d1c] hover:bg-[rgb(229,229,234)]">
              Ir a la entrada
            </Link>
          </div>
        )}
      </main>
    </ConsoleBackdrop>
  );
}
