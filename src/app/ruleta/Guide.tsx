/** Una guía en PDF: hojas de colores que se abren en abanico y, delante, la portada. still = ya quieta, en la hoja del premio. */
export default function Guide({ title, still }: { title: string; still?: boolean }) {
  return (
    <div aria-hidden className={`gd ${still ? "gd-still" : ""}`}>
      <i /><i /><i /><i />
      <div className="gd-cover">
        <span className="gd-dots"><b /><b /><b /><b /></span>
        <strong>{title}</strong>
        <small>Guía paso a paso</small>
      </div>
    </div>
  );
}
