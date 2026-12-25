import { Fragment } from "react";
import VideoPlayer from "@/components/courses/VideoPlayer";
import { BETA, CALL, DEAL, PASS, type Prize } from "@/lib/ruleta/prizes";
import Guide from "./Guide";
import Pasos from "./Pasos";
import Ticket from "./Ticket";

const nth = (i: number) => ({ "--i": i }) as React.CSSProperties;
/** Texto que entra palabra a palabra, botando. */
export const Words = ({ text }: { text: string }) =>
  text.split(" ").map((w, i) => (
    <Fragment key={i}>
      <span className="tr-word" style={nth(i)}>{w}</span>{" "}
    </Fragment>
  ));

export const main = "tr-press flex min-h-[58px] w-full items-center justify-center rounded-full bg-[#f7d150] px-6 text-[19px] font-extrabold text-[#14161f]";
export const h1 = "text-balance text-[30px] font-extrabold leading-[1.08] tracking-[-0.03em] outline-none [overflow-wrap:anywhere] sm:text-[46px]";

/** La hoja del premio: lo que se ve después de la animación. Sin «top», el premio es de ahora mismo. La usan el árbol y la página de prueba (Animaciones.tsx), así son siempre iguales. */
export default function Premio({ prize, top, title, email, test, school, onBack, backText }: { prize: Prize; top?: string; title: React.Ref<HTMLHeadingElement>; email?: string; test: boolean; school: string; onBack: () => void; backText: string }) {
  const link = prize?.story?.guide || (prize?.story?.num === PASS && prize.story.pass);
  // En el descuento, el botón importante es el de ir a la escuela: el de volver va al final, sin taparlo
  const calm = !!link || prize.story?.num === DEAL;
  return (
    <div className="mx-auto w-full max-w-[660px] pb-2 pt-3 sm:pt-8">
      <article className="tr-sheet">
        <p style={nth(1)} className="tr-pop text-center text-[17px] font-bold text-[#a3271f]">{top ?? (prize.story?.num === DEAL ? "¡Te ha tocado el Gordo de la escuela!" : "¡Te ha tocado!")}</p>
        <h1 ref={title} tabIndex={-1} className={`mt-1 text-center max-sm:text-[27px] ${h1}`}><Words text={prize.story?.title ?? "Un cuento de Pau"} /></h1>
        <div aria-hidden style={nth(3)} className="tr-pop tr-rule">★</div>
        {prize.story?.video && (
          <div style={nth(4)} className="tr-pop">
            <VideoPlayer url={`https://www.youtube.com/watch?v=${prize.story.video}`} />
            <p className="mt-4 text-balance text-center text-[17px] font-semibold">Un vídeo de Pau. Dale al play.</p>
          </div>
        )}
        {prize.story?.pass !== undefined && (
          <div>
            <Ticket still kind={prize.story.num} />
            {prize.story.num === DEAL ? (
              <Pasos code={prize.story.pass} until={prize.story.until ?? ""} test={test} school={school} />
            ) : (
              <>
                <p style={nth(5)} className="tr-pop mt-6 text-balance text-center text-[19px] font-bold leading-snug">{prize.story.num === BETA ? "Te lo has ganado por venir día tras día." : "Hay poquísimos y este es tuyo."}</p>
                <p style={nth(6)} className="tr-pop mt-1 text-balance text-center text-[17px] leading-snug text-[#4a5163]">{prize.story.num === CALL ? "Pau te escribirá a tu email para elegir el día y la hora." : prize.story.num === BETA ? "Vas a probar la nueva escuela de IA. Pau te mandará tu entrada al email que has puesto aquí." : "Entras 7 días a todos los cursos. Sin tarjeta: tocas el botón, pones tu nombre, tu email y una contraseña, y ya estás dentro."}</p>
                {email && prize.story.num !== PASS && (
                  <p style={nth(7)} className="tr-pop mt-5 rounded-2xl bg-[#eef2fb] px-4 py-3 text-center text-[17px] leading-snug">Tu email: <b className="[overflow-wrap:anywhere]">{email}</b><br />Si está mal escrito, avisa a Pau.</p>
                )}
                {!prize.story.pass && prize.story.num === PASS && (
                  <p style={nth(7)} className="tr-pop mt-5 rounded-2xl text-center bg-[#eef2fb] px-4 py-3 text-[16px] font-semibold">{test ? "Aquí irá el botón «Empezar mis 7 días». En la prueba no se da el enlace." : "Escribe a Pau y te da tu invitación."}</p>
                )}
              </>
            )}
          </div>
        )}
        {prize.story?.guide && (
          <div style={nth(4)} className="tr-pop text-center">
            <Guide still title={prize.story.title} />
            <p className="text-balance text-[18px] font-semibold leading-snug">Una guía de Pau en PDF, paso a paso. Es tuya para siempre.</p>
          </div>
        )}
        {prize.story && !prize.story.video && !prize.story.guide && prize.story.pass === undefined && (
          <div style={nth(4)} className="tr-pop text-[17px] leading-[1.65] sm:text-[19px]">
            <p className="tr-drop">{prize.story.body}</p>
            {prize.story.ref && <p className="mt-4 text-[16px] text-[#5b6070]">Idea de: {prize.story.ref}</p>}
          </div>
        )}
      </article>
      <div className={`${prize.story?.num === DEAL ? "" : "tr-sticky sticky bottom-0"} -mx-5 px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4 sm:pt-6`}>
        {link && (
          <a href={link} target="_blank" rel="noopener noreferrer" className={`${main} tr-shine mb-3`}>{prize.story?.guide ? "Abrir mi guía" : "Empezar mis 7 días"}</a>
        )}
        <button type="button" onClick={onBack} className={calm ? "tr-press min-h-[52px] w-full rounded-full bg-white px-6 text-[17px] font-bold text-[#14161f]" : `${main} tr-shine`}>{backText}</button>
      </div>
    </div>
  );
}
