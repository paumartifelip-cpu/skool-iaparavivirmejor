import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getCommunity } from "@/lib/queries";
import LoginForm from "./LoginForm";

export default async function LoginPage() {
  if (await getCurrentUser()) redirect("/classroom");
  const community = getCommunity();
  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className="w-full max-w-[420px] rounded-xl border border-line bg-white p-8 shadow-sm">
        <div className="mb-6 flex flex-col items-center gap-3 text-center">
          {community.avatar && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={community.avatar} alt="" className="h-16 w-16 rounded-xl object-cover" />
          )}
          <h1 className="text-2xl font-bold">{community.name}</h1>
          <p className="text-mute">Inicia sesión para continuar</p>
        </div>
        <LoginForm />
      </div>
    </div>
  );
}
