import { redirect } from "next/navigation";
import LightEntry from "@/components/about/LightEntry";
import { getCurrentUser } from "@/lib/auth/auth";
import { getCommunity } from "@/lib/courses/queries";
import LoginForm from "./LoginForm";
import { canEmail } from "@/lib/core/email";

/** Entrada estilo consola: fondo oscuro con luces, tu perfil y la contraseña. */
export default async function LoginPage() {
  if (await getCurrentUser()) redirect("/inicio");
  const community = await getCommunity();
  return (
    <LightEntry name={community.name} wall="short" desk="wide">
      <main className="flex flex-1 items-center justify-center pb-8 pt-2 max-sm:items-start max-sm:pb-4">
        <LoginForm canEmail={canEmail()} contactUrl={/^https:\/\//.test(process.env.CONTACT_URL ?? "") ? process.env.CONTACT_URL : null} />
      </main>
    </LightEntry>
  );
}
