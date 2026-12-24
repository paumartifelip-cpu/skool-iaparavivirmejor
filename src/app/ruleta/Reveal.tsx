"use client";

import { useState } from "react";
import { BONUS } from "@/lib/ruleta/prizes";

/** La gran revelación: el color de la casilla llena la pantalla y se abre un libro (o gira el premio de 20 $). Un toque la salta. */
export default function Reveal({ bonus, color: given, leaving, onSkip }: { bonus: boolean; color: string | null; leaving: boolean; onSkip: () => void }) {
  // Al irse, el color se queda como estaba (la ruleta ya ha vuelto a empezar)
  const [kept] = useState(given ?? "#2853b0");
  const color = given ?? kept;
  const dark = color === "#2853b0" || color === "#cf5a2a";
  return (
    <div aria-hidden onClick={onSkip} className="rl-reveal" data-leaving={leaving}>
      <div className="rl-flood" style={{ background: color }} />
      <div className="rl-rays" style={{ color: dark ? "rgba(255,255,255,.16)" : "rgba(20,22,31,.09)" }} />
      {bonus ? (
        <div className="rl-coin">{BONUS}</div>
      ) : (
        <div className="rl-book">
          <div className="rl-page" />
          <div className="rl-page rl-page2" />
          <div className="rl-cover">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/app/logo-192.png" alt="" className="h-16 w-16 rounded-full bg-white p-1" />
            <span>
              Colorín
              <br />
              Colorado
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
