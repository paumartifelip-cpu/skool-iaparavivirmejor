import Link from "next/link";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/auth";
import { listAllCards } from "@/lib/rewards/cards";
import SpecialCards from "./SpecialCards";

export default async function ManageCardsPage() {
  const user = await requireUser();
  if (user.role !== "admin") redirect("/album");
  const specials = (await listAllCards()).filter((c) => !c.course_id);
  return (
    <>
      <Link href="/album" className="mb-4 inline-block text-[15px] text-mute hover:text-ink">← Volver al álbum</Link>
      <div className="mb-6">
        <h1 className="text-[26px] font-bold">Personajes especiales</h1>
        <p className="mt-1 text-ink-2">
          Personajes que no van unidos a un curso: retos semanales, ganadores de concursos, los primeros 100 miembros…
          Para entregarlos, abre el personaje en el álbum y escribe el email del miembro.
          Los personajes de cada curso se editan desde el menú ⋯ del curso.
        </p>
        <Link href="/album/gestionar/apertura" className="mt-3 inline-block text-[15px] font-semibold text-accent hover:underline">
          🎴 Probar la animación de abrir un personaje →
        </Link>
      </div>
      <SpecialCards cards={specials} />
    </>
  );
}
