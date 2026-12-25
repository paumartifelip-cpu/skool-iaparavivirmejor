import MemberList from "@/components/members/MemberList";
import { LUCIA, miembros } from "@/lib/mirar/datos";

/** Gente inventada: los alumnos de verdad no salen en la muestra. */
export default function Page() {
  return (
    <>
      <p className="mb-4 rounded-[20px] bg-white px-4 py-3 text-[16px] leading-snug text-[#4a5163]">Personas de ejemplo. A los alumnos de verdad los conoces al entrar.</p>
      <MemberList members={miembros()} isAdmin={false} meId={LUCIA.id} />
    </>
  );
}
