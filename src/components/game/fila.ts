// Sin "use client": así lo pueden usar también las páginas del servidor.

/**
 * Fila que se desliza de lado (como las de las apps de cine): solo en el móvil.
 * Se pone en el contenedor; cada hijo lleva FILA_ITEM.
 * Siempre 2 tarjetas enteras a la vista, sin ninguna cortada por el borde (Pau, 17-12-2026: «nada partido»).
 * En el ordenador no hace nada: manda la rejilla que ya tenga el contenedor.
 */
export const FILA =
  "max-sm:flex max-sm:flex-nowrap max-sm:snap-x max-sm:snap-mandatory max-sm:gap-3 max-sm:overflow-x-auto max-sm:overscroll-x-contain max-sm:pb-2 max-sm:[scrollbar-width:none] max-sm:[&::-webkit-scrollbar]:hidden";
export const FILA_ITEM = "max-sm:shrink-0 max-sm:snap-start max-sm:!w-[calc((100%-12px)/2)]";
