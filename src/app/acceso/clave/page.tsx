import type { Metadata } from "next";
import { redirect } from "next/navigation";
import ConsoleBackdrop from "@/components/about/ConsoleBackdrop";
import { getCurrentUser } from "@/lib/auth/auth";
import { canSetPasswordFromLink } from "@/lib/auth/login-link";
import { getCommunity } from "@/lib/courses/queries";
import NewPasswordForm from "./NewPasswordForm";

export const metadata: Metadata = { title: "Tu contraseña", robots: { index: false, follow: false } };

/** Recién entrado con el enlace: puede ponerse una contraseña nueva (o seguir sin ella). */
export default async function NewPasswordPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!(await canSetPasswordFromLink(user.id))) redirect("/classroom");
  const c = await getCommunity();
  return (
    <ConsoleBackdrop name={c.name} avatar={c.avatar}>
      <main className="flex flex-1 items-center justify-center px-5 pb-20">
        <NewPasswordForm name={user.name} />
      </main>
    </ConsoleBackdrop>
  );
}
