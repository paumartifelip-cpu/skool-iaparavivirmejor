import type { Metadata } from "next";
import { redirect } from "next/navigation";
import LightEntry from "@/components/about/LightEntry";
import { getCommunity } from "@/lib/courses/queries";
import Finish from "./Finish";

export const metadata: Metadata = { title: "¡Bienvenido!", robots: { index: false } };

/** La vuelta de Stripe tras pagar: confirma el pago, deja dentro al alumno nuevo y le lleva a elegir Aventura o Master. */
export default async function BienvenidaPage({ searchParams }: { searchParams: Promise<{ s?: string }> }) {
  const { s } = await searchParams;
  if (!s) redirect("/apuntate");
  const c = await getCommunity();
  return (
    <LightEntry name={c.name} wall="short" desk="wide">
      <main className="flex flex-1 items-center justify-center pb-8 pt-2 max-sm:items-start max-sm:pb-4">
        <Finish sessionId={s} />
      </main>
    </LightEntry>
  );
}
