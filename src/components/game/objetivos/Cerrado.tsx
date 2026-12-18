import Link from "next/link";
import { Card, INK, INK2 } from "@/components/game/objetivos/ObjPage";
import Bola, { type BolaName } from "@/components/ui/Bola";

/** Una parte de Objetivos que aún no ha llegado (el juego se abre a su ritmo: una novedad por día de juego). */
export default function Cerrado({ bola, when }: { bola: BolaName; when: string }) {
  return (
    <Card className="p-6 text-center max-sm:p-5">
      <Bola name={bola} size={72} className="mx-auto block opacity-60 grayscale" />
      <p className="mt-3 text-[24px] font-bold leading-tight" style={{ color: INK }}>
        Aún está cerrado
      </p>
      <p className="mx-auto mt-1.5 max-w-[440px] text-[17px]" style={{ color: INK2 }}>
        {when}
      </p>
      <Link href="/juego" className="mx-auto mt-4 flex min-h-14 max-w-[360px] items-center justify-center rounded-full bg-[#111827] px-5 text-[17px] font-bold text-white">
        Ir a jugar
      </Link>
    </Card>
  );
}
