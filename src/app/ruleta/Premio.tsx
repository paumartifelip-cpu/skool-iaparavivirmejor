import { Fragment } from "react";
import VideoPlayer from "@/components/courses/VideoPlayer";
import { BETA, CALL, DEAL, DEAL_FROM, DEAL_LAST, isDeal, OWN, OWN_TO, PASS, PRO, usd, type Prize } from "@/lib/ruleta/prizes";
import Guide from "./Guide";
import Copiar, { Descargar } from "./Copiar";
import Pasos from "./Pasos";
import Ticket from "./Ticket";
import Validar, { PrizeCode } from "./Validar";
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

/** Los primeros pasos de los premios que da Pau en persona: la foto con el número y enviársela. */
const PHOTO: [string, string][] = [
  ["Haz una foto de esta pantalla", "O una captura. Que se vea tu número de premio: así Pau lo valida."],
  ["Envíasela a Pau por WhatsApp", "Toca el botón de WhatsApp de abajo. El mensaje ya está escrito: añade la foto y tu nombre."],
];

/** Lo que comparte por WhatsApp quien gana la semana de Claude Pro (Pau, 29-12-2026: un botón y listo). Nunca lleva el enlace del pase. */
const SHARE = "¡Me ha tocado una semana gratis de Claude Pro en el árbol de Navidad de Pau! Entra y abre tu regalo de hoy: https://arboldenavidad.paumartifelip.com";

/** Qué es cada regalo y qué hay que hacer, paso a paso (Pau, 25-12-2026: que no quede nada sin explicar). El descuento lleva los suyos con capturas, en Pasos.tsx. */
function explain(prize: Prize): { what: string; steps: [string, React.ReactNode][] } {
  const s = prize.story;
  if (s?.num === CALL)
    return {
      what: "Hablas a solas con Pau durante 10 minutos, gratis. Le preguntas lo que quieras sobre la IA.",
      steps: [
        ...PHOTO,
        ["Elegid el día y la hora", "Pau te contesta por WhatsApp y quedáis para la llamada."],
        ["Prepara tus preguntas", "Apúntalas antes: diez minutos pasan volando."],
      ],
    };
  if (s?.num === OWN)
    return {
      what: `Tu cuota de la escuela baja de ${usd(DEAL_FROM)} a ${usd(OWN_TO)} al mes, de por vida. Tienes todos los cursos y te das de baja cuando quieras.`,
      steps: [
        ...PHOTO,
        ["Espera su mensaje", `Pau te explica cómo empezar a pagar ${usd(OWN_TO)}. No te apuntes otra vez por tu cuenta: pagarías dos veces.`],
      ],
    };
  if (s?.num === BETA)
    return {
      what: "Serás de los primeros en probar la nueva escuela de IA de Pau. Eso es un «beta tester». Es gratis.",
      steps: [
        ...PHOTO,
        ["Pau te manda tu entrada", "Abre el enlace que te envíe y mira la escuela con calma."],
        ["Cuéntale a Pau qué te parece", "Qué te gusta, qué no entiendes y qué falla. Eso le ayuda a mejorarla."],
      ],
    };
  if (s?.num === PRO)
    return {
      what: "Claude es un asistente de inteligencia artificial: le escribes y te ayuda. Con el plan Pro lo usas mucho más. Lo tienes 7 días gratis.",
      steps: [
        ["Espera el email de Pau", "Pau comprueba que estás en su grupo de Skool y te manda tu enlace. Es solo para ti: no lo compartas."],
        ["Crea tu cuenta de Claude", "Te pedirá una tarjeta, pero durante los 7 días no te cobra."],
        ["Si no quieres pagar, cancela a tiempo", "Hazlo antes de que acabe la semana: en Claude, entra en Ajustes y después en Facturación. Si no cancelas, te cobran el plan Pro cada mes."],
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
  if (s?.skill !== undefined)
    return {
      what: "Es un archivo con el método de Pau para editar vídeos. Se lo das a tu IA y te prepara el plan: el gancho, los cortes, los textos, los sonidos y las animaciones.",
      steps: [
        ["Toca «Descargar mi archivo»", "Es el botón amarillo de abajo. Se guarda en tu móvil u ordenador, casi siempre en «Descargas»."],
        ["Abre tu IA", "Claude, Gemini o ChatGPT: la que uses. Empieza un chat nuevo."],
        ["Dale el archivo", "Toca el botón «+» que hay donde se escribe y elige el archivo «edicion-de-videos-estilo-pau»."],
        ["Pídele tu vídeo", "Escribe: «Sigue las instrucciones de este archivo. Quiero editar un vídeo que trata de…». Y cuéntale de qué va."],
      ],
    };
  if (s?.game)
    return {
      what: "Es una web de juegos que ha creado Pau. Hay 15: 11 para dos personas y 4 para jugar en grupo. Es gratis: no hay que descargar nada ni crear una cuenta.",
      steps: [
        ["Toca «Abrir los juegos»", "Es el botón amarillo de abajo. Se abre en otra página."],
        [
          "Elige cómo quieres jugar",
          <>
            Arriba verás tres botones:
            <span className="mt-1.5 block"><b>Local:</b> los dos con el mismo móvil.</span>
            <span className="mt-1.5 block"><b>Online:</b> cada uno con su móvil, aunque estéis lejos.</span>
            <span className="mt-1.5 block"><b>vs Máquina:</b> tú solo, contra el ordenador.</span>
          </>,
        ],
        ["Toca el juego que más te guste", "Si no sabes jugar, toca «Cómo jugar»: allí están las reglas."],
        ["Para jugar online", "Toca «Online» y después «Crear sala». Envía el enlace por WhatsApp: la otra persona lo toca y entra sola."],
        ["¿Sois más de dos?", "Los cuatro últimos juegos son para grupos, con un solo móvil. Van muy bien para estos días en familia."],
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
  const link = prize?.story?.guide || prize?.story?.game || (prize?.story?.num === PASS && prize.story.pass);
  /** Premios que da Pau en persona: el botón importante es el de escribirle */
  const sends = [CALL, BETA, PRO, OWN].includes(prize.story?.num ?? 0);
  // En el descuento, el botón importante es el de ir a la escuela: el de volver va al final, sin taparlo
  const calm = !!link || !!prize.story?.skill || prize.story?.num === DEAL || sends;
  const { what: text, steps } = explain(prize);
  const what = <p style={nth(5)} className="tr-pop mt-2 text-balance text-center text-[18px] leading-snug">{text}</p>;
  const skill = prize.story?.skill;
  // El enlace y el código solo salen donde se abrió el regalo
  const here = prize.story?.pass !== undefined;
  return (
    <div className="mx-auto w-full max-w-[660px] pb-2 pt-3 sm:pt-8">
      <article className="tr-sheet">
        <p style={nth(1)} className="tr-pop text-center text-[17px] font-bold text-[#a3271f]">{top ?? (isDeal(prize.story?.num) ? "¡Te ha tocado el Gordo de la escuela!" : "¡Te ha tocado!")}</p>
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
            {prize.story.num !== PRO && <PrizeCode code={prize.story.code} test={test} />}
            {prize.story.num === DEAL ? (
              <>
                {prize.story.until && (prize.story.code || test) && <Validar gift="escuela" code={prize.story.code} />}
                <Pasos code={prize.story.pass} until={prize.story.until ?? ""} test={test} school={school} />
              </>
            ) : (
              <>
                <p style={nth(5)} className="tr-pop mt-6 text-balance text-center text-[19px] font-bold leading-snug">{prize.story.num === BETA ? "Te lo has ganado por venir día tras día." : prize.story.num !== OWN ? "Hay poquísimos y este es tuyo." : prize.story.until ? `Este vale es solo para ti. Canjeable hasta el ${DEAL_LAST}.` : `Este vale valía hasta el ${DEAL_LAST} y ya ha terminado.`}</p>
                {what}
                {prize.story.num === PASS && !prize.story.pass && !test ? (
                  <p style={nth(7)} className="tr-pop mt-5 rounded-2xl bg-[#eef2fb] px-4 py-3 text-center text-[17px] font-semibold leading-snug">Tu invitación está en el móvil u ordenador donde abriste el regalo. Entra desde allí. Si no puedes, escríbele a Pau y te la da.</p>
                ) : (
                  <Steps steps={steps} />
                )}
                {prize.story.num === PRO && (
                  <p className="mt-4 rounded-2xl bg-[#fff3cf] px-4 py-3 text-[17px] leading-snug">
                    <b>Importante:</b> solo vale si nunca has pagado ni probado un plan de Claude. ¿Ya lo has tenido? Díselo a Pau cuando te escriba. Es un pase de invitado: si luego te suscribes, Claude puede darle una recompensa a Pau.
                  </p>
                )}
                {prize.story.num === PASS && <Validar gift="dias" code={prize.story.code} />}
                {prize.story.num === PASS && test && <p className="mt-4 text-center text-[16px] text-[#4a5163]">En la prueba no sale el botón «Empezar mis 7 días».</p>}
                {sends && <p className="mt-4 text-balance text-center text-[17px] leading-snug">{prize.story.num === PRO ? "" : "¿No usas WhatsApp? "}Pau te escribirá{email ? <> a <b className="[overflow-wrap:anywhere]">{email}</b></> : " al email que has puesto aquí"}.</p>}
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
        {prize.story && skill !== undefined && (
          <div style={nth(4)} className="tr-pop text-center">
            <Guide still title={prize.story.title} note="Para tu IA" />
            {what}
            <Steps steps={steps} />
            {skill ? <Copiar text={skill} /> : <p className="mt-4 text-[16px] text-[#4a5163]">En la prueba no salen los botones de descargar y de copiar.</p>}
          </div>
        )}
        {prize.story?.game && (
          <div style={nth(4)} className="tr-pop">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/arbol/juegos.webp" width={1200} height={630} alt="Los personajes de los juegos: una llama, un pulpo, un cerebro, dos copas, una manta, una casa y un preso" className="mt-4 h-auto w-full rounded-[20px]" />
            <div className="mt-4">{what}</div>
            <p className="mt-3 text-balance text-center text-[17px] leading-snug text-[#3a4152]">¿No tienes pareja? Juega con un amigo, con tu familia o contra la máquina.</p>
            <Steps steps={steps} />
          </div>
        )}
        {prize.story && !prize.story.video && !prize.story.guide && !prize.story.game && skill === undefined && prize.story.pass === undefined && (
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
      {sends && (
        <div className="tr-sticky sticky bottom-0 z-10 -mx-5 px-5 pb-[max(.75rem,env(safe-area-inset-bottom))] pt-4 sm:pt-6">
          {prize.story?.num === PRO ? <WhatsApp share={SHARE} text="Compartir con los amigos de Pau" /> : <WhatsApp gift={prize.story?.num === CALL ? "llamada" : prize.story?.num === OWN ? "oferta" : "beta"} code={prize.story?.code} text="Enviar la foto a Pau" />}
        </div>
      )}
      {link && (
        <div className="tr-sticky sticky bottom-0 z-10 -mx-5 px-5 pb-[max(.75rem,env(safe-area-inset-bottom))] pt-4 sm:pt-6">
          <a href={link} target="_blank" rel="noopener noreferrer" className={`${main} tr-shine`}>{prize.story?.guide ? "Abrir mi guía" : prize.story?.game ? "Abrir los juegos" : "Empezar mis 7 días"}</a>
        </div>
      )}
      {skill && (
        <div className="tr-sticky sticky bottom-0 z-10 -mx-5 px-5 pb-[max(.75rem,env(safe-area-inset-bottom))] pt-4 sm:pt-6">
          <Descargar text={skill} className={`${main} tr-shine`} />
        </div>
      )}
      <div className={`pb-[max(1rem,env(safe-area-inset-bottom))] ${link || skill || sends ? "" : "pt-4 sm:pt-6"}`}>
        <button type="button" onClick={onBack} className={calm ? "tr-press min-h-[52px] w-full rounded-full bg-white px-6 text-[17px] font-bold text-[#14161f]" : `${main} tr-shine`}>{backText}</button>
      </div>
    </div>
  );
}
