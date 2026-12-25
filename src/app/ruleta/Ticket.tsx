import { DEAL_FROM, DEAL_TO } from "@/lib/ruleta/prizes";

const nth = (i: number) => ({ "--i": i }) as React.CSSProperties;

/** El pase dorado (siete días que se van sellando y el «GRATIS» que cae encima) o, con «deal», el vale del descuento. Se ve al abrir el regalo y en la hoja (still = ya quieto). */
export default function Ticket({ still, deal }: { still?: boolean; deal?: boolean }) {
  return (
    <div aria-hidden className={`tk ${still ? "tk-still" : ""}`}>
      <div className="tk-face">
        <span className="tk-top">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/app/logo-192.png" alt="" />
          IA para Vivir Mejor
        </span>
        <span className="tk-big">
          <b>{deal ? DEAL_TO : 7}</b>
          {deal ? <span>€ al<br />mes</span> : <span>días en la<br />escuela</span>}
        </span>
        {deal ? <span className="tk-was">Antes <s>{DEAL_FROM} €</s></span> : <span className="tk-days">
          {[1, 2, 3, 4, 5, 6, 7].map((d) => (
            <i key={d} style={nth(d - 1)}>{d}</i>
          ))}
        </span>}
      </div>
      <span className="tk-free">{deal ? "PARA TI" : "GRATIS"}</span>
    </div>
  );
}
