import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import LightEntry from "@/components/about/LightEntry";
import { getCurrentUser, hasActiveSub } from "@/lib/auth/auth";
import { puertaDe } from "@/lib/auth/invite";
import { getCommunity } from "@/lib/courses/queries";
import { accesoUsadoPor } from "@/lib/auth/accesos";
import ClaimAcceso from "./ClaimAcceso";
import ClaimFree from "./ClaimFree";
import InviteForm from "./InviteForm";

// La tarjeta que sale al mandar el enlace por WhatsApp. Si se cambia la imagen, nombre de archivo nuevo: WhatsApp guarda la anterior.
const CARD = {
  title: "🎓 Tu invitación a IA para Vivir Mejor",
  description: "Toca aquí, crea tu cuenta y entra al momento.",
  images: [{ url: "/app/invitacion-1.jpg", width: 1200, height: 630, alt: "Tu invitación a IA para Vivir Mejor" }],
};
export const metadata: Metadata = {
  title: "Crea tu cuenta",
  description: CARD.description,
  robots: { index: false, follow: false },
  openGraph: { ...CARD, type: "website", siteName: "IA para Vivir Mejor", locale: "es_ES" },
  twitter: { ...CARD, card: "summary_large_image" },
};

/** La puerta del enlace de invitación: crea tu cuenta y entras al momento (sin esperar a que Pau te acepte). */
export default async function InvitePage({ params }: PageProps<"/entra/[code]">) {
  const [me, { code }] = await Promise.all([getCurrentUser(), params]);
  // Con cuenta gratis (o pagando) no hay nada que hacer aquí. Con una de prueba, el enlace gratis se la activa.
  if (me && me.access !== "pago") redirect("/inicio");
  const [c, puerta] = await Promise.all([getCommunity(), puertaDe(code)]);
  const suma = !!me && !!puerta?.acceso && !puerta.cerrado && !(await accesoUsadoPor(puerta.acceso.id, me.id));
  if (me && ((puerta?.kind !== "libre" && !suma) || hasActiveSub(me))) redirect("/inicio");
  const usado = puerta?.cerrado === "usado";
  return (
    <LightEntry
      name={c.name}
      wall="short"
      desk="wide"
      right={
        <Link href={me ? "/suscripcion" : "/login"} className="hidden rounded-full bg-white/85 px-4 py-2 text-[14px] font-semibold text-[#14161f] shadow-[0_6px_20px_-8px_rgba(0,0,0,.25)] backdrop-blur-md hover:bg-white sm:block">
          {me ? "Mi cuenta" : "Ya tengo cuenta · Entrar"}
        </Link>
      }
    >
      <main className="flex flex-1 items-center justify-center pb-8 pt-2 max-sm:items-start max-sm:pb-4">
        {me && suma ? (
          <ClaimAcceso code={code} name={me.name.split(" ")[0]} days={puerta!.days} until={puerta!.acceso!.ends_at} />
        ) : me ? (
          <ClaimFree code={code} name={me.name.split(" ")[0]} />
        ) : puerta && !puerta.cerrado ? (
          <InviteForm code={code} community={c.name} trialDays={puerta.days} planUntil={puerta.acceso?.ends_at ?? null} />
        ) : (
          <div className="mx-auto flex w-full max-w-[420px] flex-col items-center text-center">
            <span className="grid h-20 w-20 place-items-center rounded-full bg-white text-[38px] ring-1 ring-black/[.08]">🔒</span>
            <h1 className="mt-6 text-[30px] font-semibold tracking-[-0.02em]">{usado ? "Este acceso ya se ha usado" : "Este enlace ya no vale"}</h1>
            <p className="mt-3 text-[17px] leading-snug text-[#4a5163]">
              {usado ? "Si fuiste tú, entra con tu email y tu contraseña. Si no, pídele a Pau tu propio enlace." : "Pídele a Pau el enlace nuevo por WhatsApp. Si ya tienes cuenta, entra con tu email y tu contraseña."}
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
