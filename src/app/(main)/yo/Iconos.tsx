import type { ReactNode } from "react";

/** Una fila de /yo: icono fino, palabra a 17 px y mucho aire, sin caja (como en Gemini). */
export const ROW = "flex min-h-[56px] w-full items-center gap-4 rounded-xl px-1 text-left [font-size:17px] text-ink active:bg-black/[.04] [&>svg]:text-[#3a3a3c]";

/** Iconos finos de línea para las filas de /yo (como los de Gemini): 24 px, trazo de 1,6. */
const ic = (d: ReactNode) => (
  <svg viewBox="0 0 24 24" className="h-6 w-6 shrink-0" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    {d}
  </svg>
);

export const YO_ICONS = {
  buscar: ic(<><circle cx="10.5" cy="10.5" r="6.5" /><path d="m15.5 15.5 5 5" /></>),
  album: ic(<><rect x="4" y="3" width="11" height="15" rx="2" /><path d="M18 6.5 20 7a1.5 1.5 0 0 1 1 1.8l-2.7 10.6a1.5 1.5 0 0 1-1.8 1.1L10 19" /></>),
  objetivos: ic(<><circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="4.5" /><circle cx="12" cy="12" r="1" fill="currentColor" /></>),
  calendario: ic(<><rect x="3.5" y="5" width="17" height="15" rx="3" /><path d="M3.5 10h17M8 3v4M16 3v4" /></>),
  miembros: ic(<><circle cx="9" cy="8.5" r="3.5" /><path d="M2.5 19.5c.8-3.4 3.4-5 6.5-5s5.7 1.6 6.5 5" /><path d="M16 5.2a3.3 3.3 0 0 1 0 6.5M18 14.6c1.8.6 3 2.2 3.5 4.9" /></>),
  perfil: ic(<><circle cx="12" cy="8.5" r="4" /><path d="M4.5 20.5c1-4 4-6 7.5-6s6.5 2 7.5 6" /></>),
  suscripcion: ic(<><rect x="2.5" y="5.5" width="19" height="13" rx="2.5" /><path d="M2.5 10h19M6.5 15h4" /></>),
  instalar: ic(<><rect x="6" y="2.5" width="12" height="19" rx="3" /><path d="M12 7v7M9.2 11.5 12 14.3l2.8-2.8M10.5 18.5h3" /></>),
  recorrido: ic(<><circle cx="12" cy="12" r="9" /><path d="m15.5 8.5-2 5-5 2 2-5z" /></>),
  acerca: ic(<><circle cx="12" cy="12" r="9" /><path d="M12 11v5.5" /><circle cx="12" cy="7.8" r=".6" fill="currentColor" /></>),
  sonidos: ic(<><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" /><path d="M15.5 9a4.5 4.5 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11" /></>),
  aprendes: ic(<><path d="M2.5 9 12 4.5 21.5 9 12 13.5z" /><path d="M6.5 11v4.5c1.5 1.6 3.4 2.4 5.5 2.4s4-.8 5.5-2.4V11M21.5 9v5" /></>),
  ajustes: ic(<><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z" /></>),
  salir: ic(<><path d="M14 4.5H6.5a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2H14" /><path d="M10.5 12h10M17 8.5l3.5 3.5-3.5 3.5" /></>),
};
