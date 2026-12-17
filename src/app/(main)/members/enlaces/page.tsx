import Link from "next/link";
import { notFound } from "next/navigation";
import InviteLink from "@/components/members/InviteLink";
import { inviteCode, recentInviteJoins } from "@/lib/auth/invite";
import { requireUser } from "@/lib/auth/auth";

export const metadata = { title: "Enlaces de invitación" };

/** Solo Pau: los tres enlaces (gratis para siempre, prueba de 7 días y de 1 mes), fuera de la lista de Miembros. */
export default async function EnlacesPage() {
  const user = await requireUser();
  if (user.role !== "admin") notFound();
  const [libre, joins, siete, mes] = await Promise.all([inviteCode(true), recentInviteJoins(), inviteCode(true, "7"), inviteCode(true, "30")]);
  return (
    <div className="mx-auto max-w-[760px]">
      <Link href="/members" className="inline-flex min-h-10 items-center gap-1 text-[15px] font-semibold text-mute hover:text-ink">
        ‹ Miembros
      </Link>
      <h1 className="mb-1 mt-1 text-[30px] font-extrabold leading-tight tracking-[-0.02em] text-[#14161f] sm:text-[36px]">Enlaces de invitación</h1>
      <p className="mb-5 text-[15px] text-mute">Solo los ves tú. Cópialos o mándalos por WhatsApp o por correo.</p>
      <InviteLink code={libre} joins={joins} />
      <InviteLink kind="7" code={siete} joins={[]} />
      <InviteLink kind="30" code={mes} joins={[]} />
    </div>
  );
}
