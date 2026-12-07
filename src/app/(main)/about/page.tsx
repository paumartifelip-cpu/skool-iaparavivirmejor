import AboutContent from "@/components/about/AboutContent";
import AboutEditor from "@/components/about/AboutEditor";
import { requireUser } from "@/lib/auth/auth";
import { getCommunity } from "@/lib/courses/queries";

export default async function AboutPage() {
  const user = await requireUser();
  const isAdmin = user.role === "admin";
  const c = await getCommunity();
  return (
    <div>
      <AboutContent c={c} isAdmin={isAdmin} action={isAdmin ? <AboutEditor c={c} /> : undefined} />
      {isAdmin && (
        <p className="mt-4 text-center text-[13px] text-mute">
          Los visitantes ven tu portada en <a href="/unete" className="underline">/unete</a> (sin iniciar sesión).
        </p>
      )}
    </div>
  );
}
