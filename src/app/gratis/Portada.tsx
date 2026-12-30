/** La portada de un curso: la foto si la tiene; si no, un color liso con la mascota leyendo, como las tarjetas del Inicio de la escuela. */
export default function Portada({ title, cover }: { title: string; cover?: string }) {
  return (
    <span className="gr-cover">
      {cover ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={cover} alt="" width={960} height={540} />
      ) : (
        <>
          <i aria-hidden="true" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="gr-pet" src="/iconos/b-aprender@4x.webp" alt="" width={400} height={400} />
          <b aria-hidden="true">{title}</b>
        </>
      )}
    </span>
  );
}
