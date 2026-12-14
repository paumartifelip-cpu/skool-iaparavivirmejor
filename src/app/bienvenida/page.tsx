import type { Metadata } from "next";
import { redirect } from "next/navigation";
import ConsoleBackdrop from "@/components/about/ConsoleBackdrop";
import { getCommunity } from "@/lib/courses/queries";
import Finish from "./Finish";

export const metadata: Metadata = { title: "¡Bienvenido!", robots: { index: false } };

/** La vuelta de Stripe tras pagar: confirma el pago, deja dentro al alumno nuevo y le lleva a elegir Aventura o Master. */
export default async function BienvenidaPage({ searchParams }: { searchParams: Promise<{ s?: string }> }) {
  const { s } = await searchParams;
  if (!s) redirect("/apuntate");
  const c = await getCommunity();
  return (
    <ConsoleBackdrop name={c.name} avatar={c.avatar}>
      <main className="flex flex-1 items-center justify-center px-5 pb-20">
        <Finish sessionId={s} />
      </main>
    </ConsoleBackdrop>
  );
}
