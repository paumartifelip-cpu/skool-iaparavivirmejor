import type { Metadata } from "next";
import { cookies } from "next/headers";
import { OFFICIAL_URL } from "@/lib/core/site-url";
import { OPEN } from "@/lib/ruleta/prizes";
import { DEVICE_COOKIE, pastSpin } from "@/lib/ruleta/spin";
import Ruleta from "./Ruleta";

export const metadata: Metadata = {
  title: "La ruleta de premios de Pau",
  description: "Dinos si ya estás en la academia y descubre tu ruleta.",
  // Hasta que abra, que no salga en Google
  robots: { index: OPEN, follow: OPEN },
};

/** ruleta.paumartifelip.com (next.config.ts manda aquí la portada de ese subdominio). «?prueba=1»: girar sin guardar nada. */
export default async function RuletaPage({ searchParams }: { searchParams: Promise<{ prueba?: string }> }) {
  const [{ prueba }, jar] = await Promise.all([searchParams, cookies()]);
  const test = prueba === "1";
  const past = test ? null : await pastSpin(jar.get(DEVICE_COOKIE)?.value).catch(() => null);
  return <Ruleta open={OPEN} test={test} past={past} school={OFFICIAL_URL} />;
}
