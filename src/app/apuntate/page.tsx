import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import ConsoleBackdrop from "@/components/about/ConsoleBackdrop";
import { getCurrentUser } from "@/lib/auth/auth";
import { getCommunity } from "@/lib/courses/queries";
import JoinForm from "./JoinForm";

export const metadata: Metadata = { title: "Quiero apuntarme" };

/** Para quien todavía no es alumno: deja su nombre y su email y Pau le da acceso. */
export default async function ApuntatePage() {
  if (await getCurrentUser()) redirect("/classroom");
  const c = await getCommunity();
  return (
    <ConsoleBackdrop
      name={c.name}
      avatar={c.avatar}
      right={
        <Link href="/login" className="hidden rounded-full bg-white/10 px-4 py-2 text-[14px] font-semibold text-white ring-1 ring-white/15 backdrop-blur hover:bg-white/15 sm:block">
          Ya soy alumno · Entrar
        </Link>
      }
    >
      <main className="flex flex-1 items-center justify-center px-5 pb-20">
        <JoinForm price={c.price_text || null} />
      </main>
    </ConsoleBackdrop>
  );
}
