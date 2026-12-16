/** Título de página estilo consola: una palabra pequeña en azul encima y el título grande. */
export default function PageTitle({ eyebrow, title, children }: { eyebrow: string; title: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <p className="max-sm:hidden text-[13px] font-semibold uppercase tracking-[.22em] text-[#0a84ff]">{eyebrow}</p>
        <h1 className="mt-1 text-[32px] max-sm:mt-0 max-sm:text-[28px] font-bold leading-tight tracking-[-0.03em] sm:text-[40px]">{title}</h1>
      </div>
      {children}
    </div>
  );
}
