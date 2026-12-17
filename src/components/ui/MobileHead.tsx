/**
 * Móvil: el título grande de Inicio, Cursos y Comunidad en dos líneas («Hola, / Carmen»), como en la maqueta B de Pau.
 * Sube hasta la fila de la cabecera, al lado de tu inicial (la cabecera se vuelve transparente: ver data-mhead en globals.css).
 * En el ordenador no sale.
 */
export default function MobileHead({ eyebrow, title }: { eyebrow: string; title: string }) {
  return (
    <header data-mhead className="-mt-[54px] mb-[22px] sm:hidden">
      <p className="truncate pr-[150px] [font-size:20px] font-medium leading-[24px] text-[#6b7080]">{eyebrow}</p>
      <h1 className="truncate [font-size:34px] font-extrabold leading-[1.15] tracking-[-0.02em] text-[#14161f]">{title}</h1>
    </header>
  );
}
