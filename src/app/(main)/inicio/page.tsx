import HomeView from "@/components/home/HomeView";
import { requireUser } from "@/lib/auth/auth";
import { viewModeCookie } from "@/lib/courses/view";
import { homeOf } from "@/lib/home/home-data";

export const metadata = { title: "Inicio" };

/** Lo primero que ve cada alumno al entrar: lo suyo. Qué le sale se decide en lib/home/home-rules.ts. */
export default async function InicioPage() {
  const [user, cookieMode] = await Promise.all([requireUser(), viewModeCookie()]);
  const master = (cookieMode ?? user.view_mode) === "master";
  return <HomeView home={await homeOf(user, master)} name={user.name} master={master} />;
}
