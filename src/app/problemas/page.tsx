import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/auth";
import { db } from "@/lib/core/db";
import Lista, { type Problema } from "./Lista";

export const metadata: Metadata = { title: "Los problemas de la gente", robots: { index: false, follow: false } };

/** Solo Pau: lo que la gente ha escrito en eventos.paumartifelip.com, para resolverlo en la clase. eventos…/problemas trae aquí, donde ya tiene la sesión abierta. */
export default async function ProblemasPage() {
  const user = await requireUser();
  if (user.role !== "admin") notFound();
  const list = (await db.prepare("SELECT id, evento, name, problem, done, at FROM evento_problemas ORDER BY done, at DESC LIMIT 1000").all()) as Problema[];
  return (
    <main className="mx-auto min-h-dvh max-w-[820px] px-4 pb-16 pt-8 text-[#14161f]">
      <h1 className="text-[34px] font-extrabold leading-[1.1] sm:text-[44px]">Los problemas de la gente</h1>
      <p className="mt-2 text-[18px] text-[#5b6070]">Los nuevos salen solos, sin recargar.</p>
      <Lista list={list} />
    </main>
  );
}
