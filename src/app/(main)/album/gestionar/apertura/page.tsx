import Link from "next/link";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/auth";
import { db } from "@/lib/core/db";
import AperturaDemo, { type DemoCard } from "./AperturaDemo";

/** Solo admin: prueba la animación de abrir un cromo sin desbloquear nada de verdad. */
export default async function AperturaPage() {
  const user = await requireUser();
  if (user.role !== "admin") redirect("/album");
  const pick = async (rarity: string) =>
    await db
            .prepare(
              `SELECT k.name, k.image, k.focus, k.rarity, c.title AS courseTitle
         FROM cards k JOIN courses c ON c.id = k.course_id
         WHERE c.published = 1 AND k.rarity = ? AND k.image IS NOT NULL
         ORDER BY RANDOM() LIMIT 1`,
            )
            .get(rarity) as DemoCard | undefined;
  const cards: DemoCard[] = [];
  for (const r of ["comun", "plata", "oro"]) {
    const c = await pick(r);
    if (c) cards.push(c);
  }
  return (
    <>
      <Link href="/album/gestionar" className="mb-4 inline-block text-[15px] text-mute hover:text-ink">← Volver</Link>
      <h1 className="text-[26px] font-bold">Probar la apertura de personajes</h1>
      <p className="mt-1 mb-6 text-ink-2">
        Así lo ve un alumno al terminar un curso. Es solo una demostración: no se desbloquea nada y los enlaces de
        certificado no funcionan aquí. Sube el volumen. Al recargar la página salen otros personajes.
      </p>
      <AperturaDemo cards={cards} />
    </>
  );
}
