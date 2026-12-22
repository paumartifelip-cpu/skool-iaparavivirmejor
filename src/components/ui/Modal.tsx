"use client";

import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { useBackClose } from "@/lib/core/use-back-close";
import { useFreshGuard } from "@/lib/core/use-fresh-guard";

/**
 * Ventana. En el móvil es una hoja pegada abajo, del alto que queda libre (también con el teclado abierto):
 * el título y la × no se mueven y el contenido se desplaza por dentro.
 * Con `pantalla`, en el móvil ocupa la pantalla entera, como una página, con «‹» para volver (en el ordenador, igual).
 */
export default function Modal({
  title,
  onClose,
  children,
  wide,
  pantalla,
  guardKey,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  wide?: boolean;
  pantalla?: boolean;
  /** Cambia con cada pantalla nueva dentro de la misma ventana (celebraciones en fila): vuelve a protegerla. */
  guardKey?: unknown;
}) {
  // Recién salida no hace caso a los toques: el que ya iba hacia otra cosa no cae en sus botones
  const { fresh, block } = useFreshGuard(guardKey);
  // «Volver» del móvil (gesto del iPhone, flecha de Android) cierra la ventana en vez de irse de la página
  useBackClose(true, onClose);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", esc);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", esc);
      document.body.style.overflow = "";
    };
  }, [onClose]);
  const back = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const v = window.visualViewport;
    if (!v) return;
    const fit = () => {
      back.current?.style.setProperty("--alto", `${v.height}px`);
      back.current?.style.setProperty("--arriba", `${v.offsetTop}px`);
      // Con el teclado abierto queda muy poco alto: se aprietan los márgenes
      if (back.current) back.current.dataset.bajo = v.height < 340 ? "si" : "no";
    };
    fit();
    v.addEventListener("resize", fit);
    v.addEventListener("scroll", fit);
    return () => {
      v.removeEventListener("resize", fit);
      v.removeEventListener("scroll", fit);
    };
  }, []);
  return createPortal(
    <div
      ref={back}
      className={`group/modal fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/30 p-4 pt-[8vh] backdrop-blur-sm max-sm:backdrop-blur-none max-sm:bottom-auto max-sm:top-[var(--arriba,0px)] max-sm:h-[var(--alto,100dvh)] max-sm:items-end max-sm:overflow-hidden max-sm:bg-black/45 max-sm:p-0 max-sm:pt-3 ${pantalla ? "max-sm:!bg-white max-sm:!pt-0" : ""}`}
      onMouseDown={() => !fresh() && onClose()}
      onClickCapture={block}
    >
      <div
        role="dialog"
        aria-label={title}
        className={`w-full ${wide ? "max-w-3xl" : "max-w-lg"} rounded-3xl bg-white p-7 shadow-[0_24px_80px_rgba(0,0,0,.18)] max-sm:flex max-sm:max-h-full max-sm:flex-col max-sm:rounded-b-none max-sm:p-0 ${pantalla ? "max-sm:h-full max-sm:rounded-none max-sm:shadow-none" : ""}`}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className={`mb-5 flex items-center justify-between max-sm:mb-0 max-sm:shrink-0 max-sm:px-4 max-sm:py-2 max-sm:group-data-[bajo=si]/modal:py-0 ${pantalla ? "max-sm:justify-start max-sm:gap-1 max-sm:pl-1 max-sm:pt-[calc(env(safe-area-inset-top)+8px)]" : ""}`}>
          {pantalla && (
            <button onClick={onClose} aria-label="Volver" className="grid h-12 w-12 shrink-0 place-items-center rounded-full text-[34px] font-light leading-none text-ink active:bg-black/[.05] sm:hidden">
              <span className="-mt-1">‹</span>
            </button>
          )}
          <h2 className="text-[22px] font-semibold max-sm:leading-tight">{title}</h2>
          <button onClick={onClose} className={`ml-3 grid h-10 w-10 ${pantalla ? "max-sm:hidden" : ""} max-sm:h-12 max-sm:w-12 max-sm:text-[24px] shrink-0 place-items-center rounded-full bg-black/[.05] text-xl leading-none text-ink-2 hover:bg-black/10`} aria-label="Cerrar">
            ×
          </button>
        </div>
        {/* En el ordenador esta caja no cuenta: queda como siempre */}
        <div className="sm:contents max-sm:min-h-0 max-sm:flex-1 max-sm:overflow-y-auto max-sm:overscroll-contain max-sm:px-4 max-sm:pt-1 max-sm:pb-[calc(env(safe-area-inset-bottom)+16px)]">{children}</div>
      </div>
    </div>,
    document.body
  );
}

export const inputCls =
  "w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-[15px] max-sm:min-h-[48px] outline-none transition focus:border-accent focus:shadow-[0_0_0_4px_rgba(0,113,227,.12)]";
export const btnPrimary =
  "rounded-full bg-ink text-white px-5 py-2.5 text-[15px] font-semibold hover:bg-ink/85 disabled:opacity-60 max-sm:min-h-[50px]";
/** La fila de botones de una ventana: en el móvil se queda pegada abajo, siempre a la vista. */
export const modalFoot =
  "max-sm:sticky max-sm:bottom-[calc((env(safe-area-inset-bottom)+16px)*-1)] max-sm:z-10 max-sm:-mx-4 max-sm:border-t max-sm:border-line max-sm:bg-white max-sm:px-4 max-sm:pb-[calc(env(safe-area-inset-bottom)+10px)] max-sm:pt-2.5 max-sm:group-data-[bajo=si]/modal:py-1";
export const btnGhost = "rounded-full px-4 py-2.5 text-[15px] font-medium text-mute hover:bg-page hover:text-ink max-sm:min-h-[50px]";
