import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import ConsoleBackdrop from "@/components/about/ConsoleBackdrop";
import { getCurrentUser } from "@/lib/auth/auth";
import { inviteValid } from "@/lib/auth/invite";
import { getCommunity } from "@/lib/courses/queries";
import InviteForm from "./InviteForm";

export const metadata: Metadata = { title: "Crea tu cuenta", robots: { index: false, follow: false } };

/** La puerta del enlace de invitación: crea tu cuenta y entras al momento (sin esperar a que Pau te acepte). */
export default async function InvitePage({ params }: PageProps<"/entra/[code]">) {
  if (await getCurrentUser()) redirect("/classroom");
  const { code } = await params;
  const [c, ok] = await Promise.all([getCommunity(), inviteValid(code)]);
  return (
    <ConsoleBackdrop
      name={c.name}
      avatar={c.avatar}
      right={
        <Link href="/login" className="hidden rounded-full bg-white/10 px-4 py-2 text-[14px] font-semibold text-white ring-1 ring-white/15 backdrop-blur hover:bg-white/15 sm:block">
          Ya tengo cuenta · Entrar
        </Link>
      }
    >
      <main className="flex flex-1 items-center justify-center px-5 pb-20">
        {ok ? (
          <InviteForm code={code} community={c.name} />
        ) : (
          <div className="mx-auto flex w-full max-w-[420px] flex-col items-center text-center">
            <span className="grid h-20 w-20 place-items-center rounded-full bg-white/[.08] text-[38px] ring-1 ring-white/15">🔒</span>
            <h1 className="mt-6 text-[30px] font-semibold tracking-[-0.02em]">Este enlace ya no vale</h1>
            <p className="mt-3 text-[17px] leading-snug text-white/70">Pídele a Pau el enlace nuevo por WhatsApp. Si ya tienes cuenta, entra con tu email y tu contraseña.</p>
            <Link href="/login" className="ps-sel ps-big mt-8 w-full rounded-full bg-[rgb(255,255,255)] py-4 text-[17px] font-semibold text-[#0a0d1c] hover:bg-[rgb(229,229,234)]">
              Ir a la entrada
            </Link>
          </div>
        )}
      </main>
    </ConsoleBackdrop>
  );
}
