const nth = (i: number) => ({ "--i": i }) as React.CSSProperties;

/** El pase dorado: siete días que se van sellando y el «GRATIS» que cae encima. Se ve al abrir el regalo y en la hoja (still = ya quieto). */
export default function Ticket({ still }: { still?: boolean }) {
  return (
    <div aria-hidden className={`tk ${still ? "tk-still" : ""}`}>
      <div className="tk-face">
        <span className="tk-top">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/app/logo-192.png" alt="" />
          IA para Vivir Mejor
        </span>
        <span className="tk-big">
          <b>7</b>
          <span>días en la<br />escuela</span>
        </span>
        <span className="tk-days">
          {[1, 2, 3, 4, 5, 6, 7].map((d) => (
            <i key={d} style={nth(d - 1)}>{d}</i>
          ))}
        </span>
      </div>
      <span className="tk-free">GRATIS</span>
    </div>
  );
}
