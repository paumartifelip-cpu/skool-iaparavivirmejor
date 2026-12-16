"use client";

import { useEffect } from "react";
import { createPortal } from "react-dom";

export default function Modal({
  title,
  onClose,
  children,
  wide,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  wide?: boolean;
}) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", esc);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", esc);
      document.body.style.overflow = "";
    };
  }, [onClose]);
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/30 p-4 pt-[8vh] backdrop-blur-sm" onMouseDown={onClose}>
      <div
        className={`w-full ${wide ? "max-w-3xl" : "max-w-lg"} rounded-3xl bg-white p-7 shadow-[0_24px_80px_rgba(0,0,0,.18)]`}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-[22px] font-semibold">{title}</h2>
          <button onClick={onClose} className="ml-3 grid h-10 w-10 shrink-0 place-items-center rounded-full bg-black/[.05] text-xl leading-none text-ink-2 hover:bg-black/10" aria-label="Cerrar">
            ×
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body
  );
}

export const inputCls =
  "w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-[15px] outline-none transition focus:border-accent focus:shadow-[0_0_0_4px_rgba(0,113,227,.12)]";
export const btnPrimary =
  "rounded-full bg-ink text-white px-5 py-2.5 text-[15px] font-semibold hover:bg-ink/85 disabled:opacity-60";
export const btnGhost = "rounded-full px-4 py-2.5 text-[15px] font-medium text-mute hover:bg-page hover:text-ink";
