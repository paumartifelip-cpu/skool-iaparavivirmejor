import { redirect } from "next/navigation";
import ConsoleBackdrop from "@/components/about/ConsoleBackdrop";
import { getCurrentUser } from "@/lib/auth/auth";
import { getCommunity } from "@/lib/courses/queries";
import LoginForm from "./LoginForm";
import { canEmail } from "@/lib/core/email";

/** Entrada estilo consola: fondo oscuro con luces, tu perfil y la contraseña. */
export default async function LoginPage() {
  if (await getCurrentUser()) redirect("/inicio");
  const community = await getCommunity();
  return (
    <ConsoleBackdrop name={community.name} avatar={community.avatar}>
      <main className="flex flex-1 items-center justify-center px-5 pb-20 max-sm:items-start max-sm:px-4 max-sm:pb-4 max-sm:pt-1">
        <LoginForm canEmail={canEmail()} contactUrl={/^https:\/\//.test(process.env.CONTACT_URL ?? "") ? process.env.CONTACT_URL : null} />
      </main>
    </ConsoleBackdrop>
  );
}
