import { BETA, CALL, DEAL_FROM, DEAL_LAST, dealTo, isDeal, usd, PASS, PRO } from "@/lib/ruleta/prizes";

const nth = (i: number) => ({ "--i": i }) as React.CSSProperties;

/** El pase dorado (siete días que se van sellando y el «GRATIS» que cae encima) el vale del descuento, el de la llamada, el de beta tester o el de Claude Pro, según «kind» (BIGS, en prizes.ts). Se ve al abrir el regalo y en la hoja (still = ya quieto). */
export default function Ticket({ still, kind }: { still?: boolean; kind: number }) {
  const deal = isDeal(kind);
  const call = kind === CALL;
  const beta = kind === BETA;
  const pro = kind === PRO;
  return (
    <div aria-hidden className={`tk ${still ? "tk-still" : ""}`}>
      <div className="tk-face">
        <span className="tk-top">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/app/logo-192.png" alt="" />
          {pro ? <span>Un regalo de<br />Pau Martí Felip</span> : deal ? "El Gordo de la escuela" : "IA para Vivir Mejor"}
        </span>
        <span className="tk-big" data-word={beta || deal}>
          <b>{deal ? usd(dealTo(kind)) : call ? 10 : beta ? "BETA" : 7}</b>
          {deal ? <span>al mes</span> : call ? <span>minutos<br />con Pau</span> : beta ? <span>tester</span> : pro ? <span>días de<br />Claude Pro</span> : <span>días en la<br />escuela</span>}
        </span>
        {deal ? <span className="tk-was">Precio normal <s>{usd(DEAL_FROM)}</s></span> : call ? <span className="tk-was">Una llamada a solas</span> : beta ? <span className="tk-was">La nueva escuela</span> : <span className="tk-days">
          {[1, 2, 3, 4, 5, 6, 7].map((d) => (
            <i key={d} style={nth(d - 1)}>{d}</i>
          ))}
        </span>}
        {deal && <span className="tk-until">Canjeable hasta<br />el {DEAL_LAST}</span>}
      </div>
      <span className="tk-free" data-long={deal}>{kind === PASS || pro ? "GRATIS" : deal ? "DE POR VIDA" : "PARA TI"}</span>
    </div>
  );
}
