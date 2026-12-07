import Link from "next/link";
import { requireUser } from "@/lib/auth/auth";
import { getMember } from "@/lib/community/social";
import PageTitle from "@/components/layout/PageTitle";
import ProfileForm from "./ProfileForm";

export default async function PerfilPage() {
  const user = await requireUser();
  const m = (await getMember(user.id))!;
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageTitle eyebrow="Tu cuenta" title="Mi perfil">
        <Link href={`/members/${user.id}`} className="text-[15px] font-medium text-[#0071e3] hover:underline">
          Ver mi perfil público ›
        </Link>
      </PageTitle>
      <ProfileForm profile={{ name: m.name, bio: m.bio, avatar: m.avatar, location: m.location, lat: m.lat, lng: m.lng }} />
    </div>
  );
}
