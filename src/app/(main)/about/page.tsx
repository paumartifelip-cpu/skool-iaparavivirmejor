import AboutContent from "@/components/about/AboutContent";
import AboutEditor from "@/components/about/AboutEditor";
import CommunitySidebar from "@/components/community/CommunitySidebar";
import PageTitle from "@/components/layout/PageTitle";
import { requireUser } from "@/lib/auth/auth";
import { getCommunity } from "@/lib/courses/queries";

export default async function AboutPage() {
  const user = await requireUser();
  const isAdmin = user.role === "admin";
  const c = await getCommunity();
  return (
    <div className="space-y-6">
      <PageTitle eyebrow="Acerca de" title={c.name} />
      <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
        <div className="min-w-0">
          <AboutContent c={c} action={isAdmin ? <AboutEditor c={c} /> : undefined} />
          {isAdmin && (
            <p className="mt-3 text-center text-[13px] text-mute">
              Esta misma página la ven los visitantes en <a href="/unete" className="underline">/unete</a> (sin iniciar sesión).
            </p>
          )}
        </div>
        <div className="hidden lg:block">
          <CommunitySidebar isAdmin={isAdmin} />
        </div>
      </div>
    </div>
  );
}
