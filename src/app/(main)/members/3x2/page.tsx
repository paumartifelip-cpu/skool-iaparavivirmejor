import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/auth";
import { trioCoupon, trioList } from "@/lib/billing/trio";
import Grupos from "./Grupos";

export const metadata = { title: "Promoción 3x2" };

/** Solo Pau: quién ha pagado con el cupón del 3x2, con quién va cada uno, y el botón para dejar entrar a los tres. */
export default async function TrioPage() {
  const user = await requireUser();
  if (user.role !== "admin") notFound();
  const [coupon, list] = await Promise.all([trioCoupon(), trioList()]);
  return (
    <div className="mx-auto max-w-[1080px]">
      <Link href="/members" className="inline-flex min-h-12 items-center gap-1 text-[16px] font-semibold text-mute hover:text-ink">
        ‹ Miembros
      </Link>
      <h1 className="mb-1 mt-1 text-[30px] font-extrabold leading-tight tracking-[-0.02em] text-[#14161f] sm:text-[36px]">Promoción 3x2</h1>
      <p className="mb-5 text-[17px] leading-snug text-mute">Arrastra a cada persona a su grupo de 3. Cuando hayan pagado los tres, los dejas entrar. Esta página solo la ves tú.</p>
      <Grupos list={list} code={coupon?.code ?? null} />
    </div>
  );
}
