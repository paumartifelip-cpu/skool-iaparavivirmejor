/** La flecha naranja en un círculo claro, al final de las filas que se tocan (móvil, maqueta B de Pau). */
export default function Go() {
  return (
    <span aria-hidden className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#fff1e8] text-[#d4500c]">
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round">
        <path d="m9.5 6 6 6-6 6" />
      </svg>
    </span>
  );
}
