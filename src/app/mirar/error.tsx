"use client";

/** Algo ha fallado en la muestra: volver a su inicio. */
export default function ErrorMirar() {
  return (
    <div className="grid min-h-[60vh] place-items-center text-center">
      <div>
        <p className="text-[22px] font-bold">Esta parte no se ha podido enseñar</p>
        <a href="/mirar/inicio" data-mirar className="mt-5 inline-flex min-h-[52px] items-center rounded-full bg-[#14161f] px-7 text-[17px] font-semibold text-white">Volver al inicio</a>
      </div>
    </div>
  );
}
