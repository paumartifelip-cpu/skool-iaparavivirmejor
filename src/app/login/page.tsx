import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/auth";
import { getCommunity } from "@/lib/courses/queries";
import LoginForm from "./LoginForm";
import Clock from "./Clock";

/** Entrada estilo consola: fondo oscuro con luces, tu perfil y la contraseña. */
export default async function LoginPage() {
  if (await getCurrentUser()) redirect("/classroom");
  const community = await getCommunity();
  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden bg-[linear-gradient(180deg,#f7f9ff_0%,#eef2fb_100%)] text-[#0b1020]">
      {/* Luces del fondo */}
      <span aria-hidden className="login-glow pointer-events-none absolute -left-[20%] top-[-30%] h-[80vh] w-[80vw] rounded-full bg-[radial-gradient(closest-side,rgba(10,132,255,.22),transparent)] blur-2xl" />
      <span aria-hidden className="login-glow2 pointer-events-none absolute -right-[25%] bottom-[-35%] h-[85vh] w-[85vw] rounded-full bg-[radial-gradient(closest-side,rgba(140,110,255,.22),transparent)] blur-2xl" />
      <span aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-[45vh] bg-[radial-gradient(120%_70%_at_50%_100%,rgba(10,132,255,.10),transparent)]" />

      <header className="relative flex items-center justify-between px-8 py-6">
        <div className="flex items-center gap-3">
          {community.avatar && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={community.avatar} alt="" className="h-10 w-10 rounded-xl object-cover" />
          )}
          <span className="text-[16px] font-semibold text-[#0b1020]/80">{community.name}</span>
        </div>
        <Clock />
      </header>

      <main className="relative flex flex-1 items-center justify-center px-5 pb-20">
        <LoginForm contactUrl={/^https:\/\//.test(process.env.CONTACT_URL ?? "") ? process.env.CONTACT_URL : null} />
      </main>
    </div>
  );
}
