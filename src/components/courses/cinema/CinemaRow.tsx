"use client";

import { useRef } from "react";

/** Fila horizontal deslizable con flechas, como en las plataformas de series. */
export default function CinemaRow({ title, children }: { title: string; children: React.ReactNode }) {
  const scroller = useRef<HTMLDivElement>(null);
  const move = (dir: 1 | -1) => {
    const el = scroller.current;
    if (el) el.scrollBy({ left: dir * (el.clientWidth - 60), behavior: "smooth" });
  };
  return (
    <section className="group/row relative">
      <h2 className="mb-3 px-6 max-sm:mb-2.5 max-sm:px-4 max-sm:text-[18px] max-sm:font-semibold text-[20px] font-bold tracking-tight text-white md:px-10 md:text-[22px]">{title}</h2>
      <div className="relative">
        {/* En el móvil sin franjas: la tarjeta que asoma por la derecha dice que hay más */}
        <div ref={scroller} className="no-scrollbar flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-smooth scroll-px-6 px-6 pb-4 pt-1 max-sm:scroll-px-4 max-sm:px-4 max-sm:pb-1 md:scroll-px-10 md:px-10">
          {children}
        </div>
        <Arrow side="left" onClick={() => move(-1)} />
        <Arrow side="right" onClick={() => move(1)} />
      </div>
    </section>
  );
}

function Arrow({ side, onClick }: { side: "left" | "right"; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={side === "left" ? "Anteriores" : "Siguientes"}
      className={`absolute inset-y-0 z-10 grid w-6 place-items-center max-sm:hidden bg-[#141414] text-3xl text-white md:w-10 ${
        side === "left" ? "left-0" : "right-0"
      }`}
    >
      {/* La franja tapa el borde para que ninguna tarjeta se vea cortada; la flecha aparece al pasar el ratón. */}
      <span className="hidden opacity-0 transition group-hover/row:opacity-100 md:block">{side === "left" ? "‹" : "›"}</span>
    </button>
  );
}
