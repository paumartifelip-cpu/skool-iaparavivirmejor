/**
 * Móvil: el título grande de Inicio, Cursos y Comunidad en dos líneas («Hola, / Carmen»), como en la maqueta B de Pau.
 * Sube hasta la fila de la cabecera, al lado de tu inicial (la cabecera se vuelve transparente: ver data-mhead en globals.css).
 * En el ordenador no sale.
 */
/** Ordenador (con data-pc): el mismo título en dos líneas, en grande. */
export function DeskHead({ eyebrow, title }: { eyebrow: string; title: string }) {
  return (
    <header className="pc-only-block mb-9">
      <p className="text-[28px] font-medium leading-tight text-[#6b7080]">{eyebrow}</p>
      <h1 className="[overflow-wrap:anywhere] text-[60px] font-extrabold leading-[1.05] tracking-[-0.025em] text-[#14161f]">{title}</h1>
    </header>
  );
}

export default function MobileHead({ eyebrow, title }: { eyebrow: string; title: string }) {
  return (
    <header data-mhead className="-mt-[54px] mb-[22px] sm:hidden">
      <p className="truncate pr-[150px] [font-size:20px] font-medium leading-[24px] text-[#6b7080]">{eyebrow}</p>
      <h1 className="truncate [font-size:34px] font-extrabold leading-[1.15] tracking-[-0.02em] text-[#14161f]">{title}</h1>
    </header>
  );
}
