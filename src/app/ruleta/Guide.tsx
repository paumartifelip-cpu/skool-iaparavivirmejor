/** Una guía en PDF (o la habilidad de Pau, con otra «note»): hojas de colores que se abren en abanico y, delante, la portada. still = ya quieta, en la hoja del premio. */
export default function Guide({ title, still, note = "Guía paso a paso" }: { title: string; still?: boolean; note?: string }) {
  return (
    <div aria-hidden className={`gd ${still ? "gd-still" : ""}`}>
      <i /><i /><i /><i />
      <div className="gd-cover">
        <span className="gd-dots"><b /><b /><b /><b /></span>
        <strong>{title}</strong>
        <small>{note}</small>
      </div>
    </div>
  );
}
