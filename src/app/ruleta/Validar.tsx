import WhatsApp from "./WhatsApp";

/** El número del premio gordo, bien grande, para que salga en la foto. Sin número: se está mirando desde otro móvil. */
export function PrizeCode({ code, test }: { code?: string; test: boolean }) {
  const n = code ?? (test ? "123456" : "");
  return (
    <div className="mx-auto mt-6 max-w-[420px] rounded-[20px] border-[3px] border-[#14161f] bg-white px-4 py-3 text-center">
      <p className="text-[17px] font-bold">Tu número de premio</p>
      {n ? <p className="select-all text-[clamp(34px,11vw,46px)] font-black leading-tight tracking-[.08em] tabular-nums">{n}</p> : <p className="mt-1 text-[17px] leading-snug">Lo verás en el móvil u ordenador donde abriste el regalo.</p>}
      {n && !code && <p className="text-[16px] text-[#4a5163]">Es de ejemplo: en la prueba no hay premio.</p>}
    </div>
  );
}

/** Cómo se valida: una foto de esta pantalla, a Pau, por WhatsApp (Pau, 25-12-2026). */
export default function Validar({ gift, code }: { gift: "dias" | "escuela"; code?: string }) {
  return (
    <section className="mt-6 rounded-[22px] bg-[#e9f3ee] px-4 pb-4 pt-4 text-center">
      <h2 className="text-[22px] font-extrabold leading-tight tracking-[-0.02em]">{gift === "escuela" ? "Envía una foto a Pau para validar tu premio" : "Valida tu premio"}</h2>
      {gift === "escuela" && <p className="mt-2 text-balance text-[18px] font-bold leading-snug">Es obligatorio: Pau tiene que ver tu foto para darlo por bueno.</p>}
      <p className="mt-2 text-balance text-[17px] leading-snug">Haz una foto o una captura de esta pantalla donde se vea <b>tu número de premio</b> y envíasela a Pau por WhatsApp. ¿Dudas? Pregúntaselas ahí mismo.</p>
      <WhatsApp gift={gift} code={code} text="Enviar la foto a Pau" className="mt-3" />
    </section>
  );
}
