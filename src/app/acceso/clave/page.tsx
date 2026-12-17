import type { Metadata } from "next";
import { redirect } from "next/navigation";
import LightEntry from "@/components/about/LightEntry";
import { getCurrentUser } from "@/lib/auth/auth";
import { canSetPasswordFromLink } from "@/lib/auth/login-link";
import { getCommunity } from "@/lib/courses/queries";
import NewPasswordForm from "./NewPasswordForm";

export const metadata: Metadata = { title: "Tu contraseña", robots: { index: false, follow: false } };

/** Recién entrado con el enlace: puede ponerse una contraseña nueva (o seguir sin ella). */
export default async function NewPasswordPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!(await canSetPasswordFromLink(user.id))) redirect("/inicio");
  const c = await getCommunity();
  return (
    <LightEntry name={c.name} wall="short" desk="wide">
      <main className="flex flex-1 items-center justify-center pb-8 pt-2 max-sm:items-start max-sm:pb-4">
        <NewPasswordForm name={user.name} />
      </main>
    </LightEntry>
  );
}
