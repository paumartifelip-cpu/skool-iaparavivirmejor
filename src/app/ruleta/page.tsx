import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import { OFFICIAL_URL } from "@/lib/core/site-url";
import { nextSchoolDay } from "@/lib/core/today";
import { giftToday, OPEN } from "@/lib/ruleta/prizes";
import { DEVICE_COOKIE, pastOf, samples, TEST_COOKIE } from "@/lib/ruleta/spin";
import Animaciones from "./Animaciones";
import Arbol from "./Arbol";

export const viewport: Viewport = { themeColor: "#0b1430", width: "device-width", initialScale: 1, viewportFit: "cover" };

export const metadata: Metadata = {
  title: "Los regalos de Pau",
  description: "Un regalo cada día debajo del árbol, del 25 al 31 de diciembre.",
  // Hasta que abra, que no salga en Google
  robots: { index: OPEN, follow: OPEN },
};

/** Cuándo se abre el siguiente regalo (la medianoche de España) y cuánto falta, con el reloj del servidor: el del móvil puede ir mal. */
const nextGift = () => {
  const at = nextSchoolDay();
  return { at, left: at - Date.now() };
};

/** arboldenavidad.paumartifelip.com (next.config.ts manda aquí la portada de ese subdominio). «?prueba=1»: abrir regalos sin guardar nada. «?animaciones=1»: verlas todas de una en una. */
export default async function RuletaPage({ searchParams }: { searchParams: Promise<{ prueba?: string; animaciones?: string }> }) {
  const [{ prueba, animaciones }, jar] = await Promise.all([searchParams, cookies()]);
  if (animaciones) {
    const [tale, guide] = await samples();
    return <Animaciones school={OFFICIAL_URL} tale={tale} guide={guide} games={animaciones === "juegos"} />;
  }
  const test = prueba ? prueba === "1" : !OPEN && jar.get(TEST_COOKIE)?.value === "1";
  // Si la lectura falla un momento, se repite: si no, quien ya tiene regalos parecería nuevo
  const mine = () => pastOf(jar.get(DEVICE_COOKIE)?.value);
  const past = test ? null : await mine().catch(mine).catch(() => null);
  return <Arbol open={OPEN} now={giftToday()} next={nextGift()} test={test} forget={prueba === "0"} past={past} school={OFFICIAL_URL} />;
}
