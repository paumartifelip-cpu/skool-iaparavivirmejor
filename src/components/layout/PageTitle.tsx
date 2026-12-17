/** Título de página con la estética nueva (como «Hola, / Pau» en Inicio): la palabra de encima en gris y el título grande y grueso. */
export default function PageTitle({ eyebrow, title, children }: { eyebrow: string; title: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <p className="max-sm:hidden text-[24px] font-medium leading-tight text-[#6b7080]">{eyebrow}</p>
        <h1 className="text-[28px] font-extrabold leading-[1.1] tracking-[-0.025em] text-[#14161f] sm:text-[48px]">{title}</h1>
      </div>
      {children}
    </div>
  );
}
