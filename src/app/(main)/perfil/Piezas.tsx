import type { ReactNode } from "react";

/*
 * Piezas de «Mi perfil» con la estética nueva (Pau, 17-12-2026): tarjetas blancas planas sobre el gris,
 * filas de lista como las del iPhone (icono, título, subtítulo gris y flecha) y botones naranjas grandes.
 */

export const CARD = "rounded-[28px] bg-white p-6 max-sm:rounded-[24px] max-sm:p-5";
/** Lista agrupada: las filas van separadas por una raya fina. */
export const CARD_LIST = "divide-y divide-black/[.07] overflow-hidden rounded-[28px] bg-white max-sm:rounded-[24px]";
export const H2 = "text-[20px] font-semibold leading-tight tracking-[-0.01em] text-ink";
export const LABEL = "mb-1.5 block text-[15px] font-semibold text-ink-2";
export const FIELD =
  "w-full min-h-[52px] rounded-2xl border border-transparent bg-[#f2f2f6] px-4 py-3 text-[17px] text-ink outline-none transition placeholder:text-[#8e8e93] focus:border-[#ff6a1a] focus:bg-white";
export const PRIMARY =
  "inline-flex min-h-[52px] items-center justify-center gap-2 rounded-full bg-[#ff6a1a] px-7 text-[17px] font-semibold text-white transition-colors hover:bg-[#f25c0c] active:bg-[#e2530a] disabled:opacity-50";
export const SECOND =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-[#f2f2f6] px-5 text-[16px] font-semibold text-ink transition-colors hover:bg-[#e8e8ee] active:bg-[#dedee6] disabled:opacity-50";

/** Icono de línea fina (24 px, trazo 1,7), como los de /yo. */
export const ic = (d: ReactNode) => (
  <svg viewBox="0 0 24 24" className="h-[22px] w-[22px] shrink-0" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    {d}
  </svg>
);

export const ICONS = {
  clave: ic(<><rect x="4.5" y="10.5" width="15" height="10" rx="2.5" /><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" /><path d="M12 14.5v2" /></>),
  correo: ic(<><rect x="3" y="5.5" width="18" height="13" rx="2.5" /><path d="m3.5 7 8.5 6 8.5-6" /></>),
  aparatos: ic(<><rect x="2.5" y="4.5" width="14" height="10" rx="1.8" /><path d="M6 18h7M9.5 14.5V18" /><rect x="16" y="9" width="5.5" height="11" rx="1.5" /></>),
  tarjeta: ic(<><rect x="2.5" y="5.5" width="19" height="13" rx="2.5" /><path d="M2.5 10h19M6.5 15h4" /></>),
  arroba: ic(<><circle cx="12" cy="12" r="3.8" /><path d="M15.8 12v1.4a2.6 2.6 0 0 0 5.2 0V12a9 9 0 1 0-3.6 7.2" /></>),
  fecha: ic(<><rect x="3.5" y="5" width="17" height="15" rx="3" /><path d="M3.5 10h17M8 3v4M16 3v4" /></>),
  persona: ic(<><circle cx="12" cy="8.5" r="4" /><path d="M4.5 20.5c1-4 4-6 7.5-6s6.5 2 7.5 6" /></>),
  ojo: ic(<><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" /><circle cx="12" cy="12" r="3" /></>),
};

export const Chevron = ({ open }: { open?: boolean }) => (
  <svg viewBox="0 0 24 24" className={`h-5 w-5 shrink-0 text-[#c7c7cc] transition-transform ${open === undefined ? "" : open ? "rotate-90" : ""}`} fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="m9.5 6 6 6-6 6" />
  </svg>
);

/** El circulito gris con el icono, a la izquierda de cada fila. */
export const Bolita = ({ children }: { children: ReactNode }) => (
  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#f2f2f6] text-[#3a3a3c]">{children}</span>
);

/** Texto de una fila: título y, debajo, una línea gris. */
export const Textos = ({ title, sub }: { title: ReactNode; sub?: ReactNode }) => (
  <span className="min-w-0 flex-1">
    <span className="block text-[17px] leading-snug text-ink">{title}</span>
    {sub && <span className="block truncate text-[15px] leading-snug text-[#8e8e93]">{sub}</span>}
  </span>
);

export const ROW = "flex min-h-[64px] w-full items-center gap-3.5 px-5 py-2.5 text-left max-sm:px-4";
