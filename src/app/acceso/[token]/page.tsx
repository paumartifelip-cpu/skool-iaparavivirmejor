import type { Metadata } from "next";
import Link from "next/link";
import LightEntry from "@/components/about/LightEntry";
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
    <LightEntry name={c.name} wall="short" desk="wide">
      <main className="flex flex-1 items-center justify-center pb-8 pt-2 max-sm:items-start max-sm:pb-4">
        {who ? (
          <EnterForm token={token} name={who.name} />
        ) : (
          <div className="mx-auto flex w-full max-w-[420px] flex-col items-center text-center">
            <span className="grid h-20 w-20 place-items-center rounded-full bg-white text-[38px] ring-1 ring-black/[.08]">🔒</span>
            <h1 className="mt-6 text-[30px] font-semibold tracking-[-0.02em]">Este enlace ya no vale</h1>
            <p className="mt-3 text-[17px] leading-snug text-[#4a5163]">
              Cada enlace sirve una sola vez y dura 48 horas. En la entrada, pulsa «¿Has olvidado tu contraseña?» y te llega uno nuevo al correo.
            </p>
            <Link href="/login" className="ps-sel ps-big mt-8 w-full rounded-full bg-[#14161f] py-4 text-[17px] font-semibold text-white hover:bg-black">
              Ir a la entrada
            </Link>
          </div>
        )}
      </main>
    </LightEntry>
  );
}
