import { Fragment } from "react";
import VideoPlayer from "@/components/courses/VideoPlayer";
import { BETA, CALL, DEAL, PASS, type Prize } from "@/lib/ruleta/prizes";
import Guide from "./Guide";
import Pasos from "./Pasos";
import Ticket from "./Ticket";
import WhatsApp from "./WhatsApp";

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

/** Qué es cada regalo y qué hay que hacer, paso a paso (Pau, 25-12-2026: que no quede nada sin explicar). El descuento lleva los suyos con capturas, en Pasos.tsx. */
function explain(prize: Prize, email?: string): { what: string; steps: [string, React.ReactNode][] } {
  const s = prize.story;
  const to = email ? <> a <b className="[overflow-wrap:anywhere]">{email}</b></> : " al email que has puesto aquí";
  if (s?.num === CALL)
    return {
      what: "Hablas a solas con Pau durante 10 minutos, gratis. Le preguntas lo que quieras sobre la IA.",
      steps: [
        ["Escribe a Pau por WhatsApp", "Toca el botón de WhatsApp de abajo. Se abre un mensaje ya escrito."],
        ["Pon tu nombre y envíalo", "Solo falta tu nombre al final. Luego toca la flecha de enviar."],
        ["Elegid el día y la hora", "Pau te contesta por WhatsApp y quedáis para la llamada."],
        ["Prepara tus preguntas", "Apúntalas antes: diez minutos pasan volando."],
      ],
    };
  if (s?.num === BETA)
    return {
      what: "Serás de los primeros en probar la nueva escuela de IA de Pau. Eso es un «beta tester». Es gratis.",
      steps: [
        ["Ahora no tienes que hacer nada", <>Pau te mandará tu entrada{to}.</>],
        ["Mira tu correo estos días", "Si no lo ves, busca también en «spam» o «correo no deseado»."],
        ["Entra y pruébala", "Abre el enlace del correo y mira la escuela con calma."],
        ["Cuéntale a Pau qué te parece", "Qué te gusta, qué no entiendes y qué falla. Eso le ayuda a mejorarla."],
      ],
    };
  if (s?.num === PASS)
    return {
      what: "Entras 7 días en la escuela de Pau y ves todos los cursos. Es gratis y no se pide tarjeta.",
      steps: [
        ["Toca «Empezar mis 7 días»", "Es el botón amarillo de abajo. Se abre otra página."],
        ["Crea tu cuenta", "Pon tu nombre, tu email y una contraseña de 8 letras o números, o más. Apúntatela."],
        ["Ya estás dentro", "Toca «Crear mi cuenta y entrar» y elige el curso que quieras."],
        ["A los 7 días se acaba solo", "No pagas nada ni tienes que darte de baja."],
      ],
    };
  if (s?.guide)
    return {
      what: "Es una guía de Pau en PDF: un documento para leer, con todo explicado paso a paso. Es tuya para siempre.",
      steps: [
        ["Toca «Abrir mi guía»", "Es el botón amarillo de abajo. Se abre en otra página."],
        ["Léela con calma", "Sube la pantalla con el dedo para pasar de página."],
        ["Haz lo que explica", "Ve paso a paso, sin prisa. No hace falta hacerlo todo hoy."],
      ],
    };
  if (s?.video)
    return {
      what: "Es un vídeo de Pau. Lo ves aquí mismo, gratis.",
      steps: [
        ["Toca el botón rojo", "El vídeo empieza en esta misma página."],
        ["Sube el volumen", "Si no oyes nada, mira que el móvil no esté en silencio."],
        ["Prueba lo que enseña", "Puedes pararlo y seguir cuando quieras."],
      ],
    };
  return { what: "Es un cuento corto. Solo tienes que leerlo: se tarda un minuto y deja algo en qué pensar.", steps: [] };
}

function Steps({ steps }: { steps: [string, React.ReactNode][] }) {
  return (
    <>
      <h2 className="mt-6 text-center text-[22px] font-extrabold leading-tight tracking-[-0.02em]">Qué tienes que hacer</h2>
      <ol className="mt-3 grid gap-2.5 text-left">
        {steps.map(([name, text], i) => (
          <li key={name} style={nth(6 + i)} className="tr-pop flex gap-3 rounded-2xl bg-[#eef2fb] px-3.5 py-3">
            <span aria-hidden className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#14161f] text-[18px] font-extrabold text-white">{i + 1}</span>
            <span className="min-w-0">
              <b className="block text-[18px] font-extrabold leading-snug">{name}</b>
              <span className="block text-[17px] leading-snug text-[#3a4152]">{text}</span>
            </span>
          </li>
        ))}
      </ol>
    </>
  );
}

/** La hoja del premio: lo que se ve después de la animación. Sin «top», el premio es de ahora mismo. La usan el árbol y la página de prueba (Animaciones.tsx), así son siempre iguales. */
export default function Premio({ prize, top, title, email, test, school, day, onBack, backText }: { prize: Prize; top?: string; title: React.Ref<HTMLHeadingElement>; email?: string; test: boolean; school: string; day?: number; onBack: () => void; backText: string }) {
  const link = prize?.story?.guide || (prize?.story?.num === PASS && prize.story.pass);
  // En el descuento, el botón importante es el de ir a la escuela: el de volver va al final, sin taparlo
  const calm = !!link || prize.story?.num === DEAL || prize.story?.num === CALL;
  const { what: text, steps } = explain(prize, email);
  const what = <p style={nth(5)} className="tr-pop mt-2 text-balance text-center text-[18px] leading-snug">{text}</p>;
  // El enlace y el código solo salen donde se abrió el regalo
  const here = prize.story?.num === PASS || prize.story?.num === DEAL;
  return (
    <div className="mx-auto w-full max-w-[660px] pb-2 pt-3 sm:pt-8">
      <article className="tr-sheet">
        <p style={nth(1)} className="tr-pop text-center text-[17px] font-bold text-[#a3271f]">{top ?? (prize.story?.num === DEAL ? "¡Te ha tocado el Gordo de la escuela!" : "¡Te ha tocado!")}</p>
        <h1 ref={title} tabIndex={-1} className={`mt-1 text-center max-sm:text-[27px] ${h1}`}><Words text={prize.story?.title ?? "Un cuento de Pau"} /></h1>
        <div aria-hidden style={nth(3)} className="tr-pop tr-rule">★</div>
        {prize.story?.video && (
          <div style={nth(4)} className="tr-pop">
            <VideoPlayer url={`https://www.youtube.com/watch?v=${prize.story.video}`} />
            <div className="mt-4">{what}</div>
            <Steps steps={steps} />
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
                {what}
                {prize.story.num === PASS && !prize.story.pass && !test ? (
                  <p style={nth(7)} className="tr-pop mt-5 rounded-2xl bg-[#eef2fb] px-4 py-3 text-center text-[17px] font-semibold leading-snug">Tu invitación está en el móvil u ordenador donde abriste el regalo. Entra desde allí. Si no puedes, escríbele a Pau y te la da.</p>
                ) : (
                  <Steps steps={steps} />
                )}
                {prize.story.num === PASS && <WhatsApp gift="dias" text="¿Dudas? Escribe a Pau" className="mt-4" />}
                {prize.story.num === PASS && test && <p className="mt-4 text-center text-[16px] text-[#4a5163]">En la prueba no sale el botón «Empezar mis 7 días».</p>}
                {prize.story.num === CALL && <p className="mt-4 text-balance text-center text-[17px] leading-snug">¿No usas WhatsApp? Pau te escribirá{email ? <> a <b className="[overflow-wrap:anywhere]">{email}</b></> : " al email que has puesto aquí"}.</p>}
                {email && prize.story.num === BETA && <p className="mt-4 text-balance text-center text-[17px] leading-snug">¿Tu email está mal escrito? Avisa a Pau.</p>}
              </>
            )}
          </div>
        )}
        {prize.story?.guide && (
          <div style={nth(4)} className="tr-pop text-center">
            <Guide still title={prize.story.title} />
            {what}
            <Steps steps={steps} />
          </div>
        )}
        {prize.story && !prize.story.video && !prize.story.guide && prize.story.pass === undefined && (
          <div style={nth(4)} className="tr-pop text-[17px] leading-[1.65] sm:text-[19px]">
            <div className="mb-4 rounded-2xl bg-[#eef2fb] px-4 pb-3 pt-1">{what}</div>
            <p className="tr-drop">{prize.story.body}</p>
            {prize.story.ref && <p className="mt-4 text-[16px] text-[#5b6070]">Idea de: {prize.story.ref}</p>}
          </div>
        )}
        <p className="mt-6 border-t-2 border-[#e6cf98] pt-4 text-balance text-center text-[17px] leading-snug">
          <b>Tu regalo se queda guardado.</b> Para verlo otra vez, entra en esta página{here ? " desde este mismo móvil u ordenador" : ""} y toca el regalo{day ? ` del ${day}` : ""}.
        </p>
      </article>
      {/* Solo se queda fijo abajo el botón que hay que tocar; el de volver, al final de la hoja */}
      {prize.story?.num === CALL && (
        <div className="tr-sticky sticky bottom-0 z-10 -mx-5 px-5 pb-[max(.75rem,env(safe-area-inset-bottom))] pt-4 sm:pt-6">
          <WhatsApp gift="llamada" text="Escribir a Pau por WhatsApp" />
        </div>
      )}
      {link && (
        <div className="tr-sticky sticky bottom-0 z-10 -mx-5 px-5 pb-[max(.75rem,env(safe-area-inset-bottom))] pt-4 sm:pt-6">
          <a href={link} target="_blank" rel="noopener noreferrer" className={`${main} tr-shine`}>{prize.story?.guide ? "Abrir mi guía" : "Empezar mis 7 días"}</a>
        </div>
      )}
      <div className={`pb-[max(1rem,env(safe-area-inset-bottom))] ${link || prize.story?.num === CALL ? "" : "pt-4 sm:pt-6"}`}>
        <button type="button" onClick={onBack} className={calm ? "tr-press min-h-[52px] w-full rounded-full bg-white px-6 text-[17px] font-bold text-[#14161f]" : `${main} tr-shine`}>{backText}</button>
      </div>
    </div>
  );
}
