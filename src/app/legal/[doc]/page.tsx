import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import LegalFrame from "@/components/layout/LegalFrame";
import { getCommunity } from "@/lib/courses/queries";
import { LEGAL } from "@/lib/legal";

const DOCS = {
  aviso: "Aviso legal",
  condiciones: "Condiciones de la suscripción",
  privacidad: "Política de privacidad",
  cookies: "Política de cookies",
} as const;
type Doc = keyof typeof DOCS;

export async function generateMetadata({ params }: { params: Promise<{ doc: string }> }): Promise<Metadata> {
  const { doc } = await params;
  return { title: DOCS[doc as Doc] ?? "Legal", robots: { index: false } };
}

const H = ({ children }: { children: React.ReactNode }) => <h2 className="mt-8 text-[21px] font-bold tracking-[-0.01em] text-[#14161f] first:mt-0">{children}</h2>;
const P = ({ children }: { children: React.ReactNode }) => <p className="mt-3">{children}</p>;

function Owner() {
  return (
    <ul className="mt-3 list-disc space-y-1 pl-5">
      <li>Titular: {LEGAL.owner}</li>
      {LEGAL.nif && <li>NIF: {LEGAL.nif}</li>}
      {LEGAL.address && <li>Domicilio: {LEGAL.address}</li>}
      {LEGAL.email && (
        <li>
          Email de contacto: <a href={`mailto:${LEGAL.email}`} className="underline">{LEGAL.email}</a>
        </li>
      )}
    </ul>
  );
}

const contact = LEGAL.email ? `escribiendo a ${LEGAL.email}` : "escribiendo a Pau desde la propia comunidad";

/** Aviso legal, privacidad y cookies: públicos, sin entrar. */
export default async function LegalPage({ params }: { params: Promise<{ doc: string }> }) {
  const { doc } = await params;
  if (!(doc in DOCS)) notFound();
  const c = await getCommunity();
  const site = c.name;

  return (
    <LegalFrame name={site}>
    <main className="mx-auto w-full max-w-[760px] px-5 pb-12 pt-2 max-sm:px-4 max-sm:pb-6 sm:pt-6">
      <p className="text-[20px] font-medium leading-tight text-[#6b7080] sm:text-[24px]">Información legal</p>
      <h1 className="text-[34px] font-extrabold leading-[1.1] tracking-[-0.02em] text-[#14161f] sm:text-[44px]">{DOCS[doc as Doc]}</h1>
      <p className="mt-2 text-[16px] text-[#6b7080]">Última actualización: {LEGAL.updated}</p>
      <article className="mt-6 rounded-[28px] bg-white p-7 text-[17px] leading-relaxed text-ink-2 max-sm:rounded-[24px] max-sm:p-5 sm:p-10">

        {doc === "aviso" && (
          <>
            <H>Quién está detrás</H>
            <P>Esta web ({site}) es una comunidad online de formación sobre inteligencia artificial. La lleva:</P>
            <Owner />
            <H>Uso de la web</H>
            <P>
              Para entrar hace falta una cuenta. Te comprometes a usarla tú y a tratar con respeto al resto de miembros: no se permiten insultos, spam,
              publicidad no pedida ni contenido ilegal. El titular puede borrar publicaciones o cuentas que no cumplan estas normas.
            </P>
            <H>Propiedad intelectual</H>
            <P>
              Los cursos, vídeos, textos, imágenes, personajes y el juego son del titular o tiene permiso para usarlos. Puedes verlos para tu
              aprendizaje, pero no copiarlos, descargarlos para redistribuirlos, venderlos ni compartir tu cuenta con otras personas.
            </P>
            <P>Lo que tú publicas en la comunidad sigue siendo tuyo; nos das permiso para mostrarlo dentro de la comunidad mientras no lo borres.</P>
            <H>Responsabilidad</H>
            <P>
              El contenido es formativo. Las herramientas de IA cambian a menudo y sus resultados pueden equivocarse: revisa siempre lo que te den antes
              de usarlo en tu trabajo, tu salud o tu dinero. El titular no responde de las webs y servicios de terceros enlazados.
            </P>
            <H>Ley aplicable</H>
            <P>Se aplica la ley española. Si eres consumidor, puedes acudir a los juzgados de tu domicilio.</P>
          </>
        )}

        {doc === "condiciones" && (
          <>
            <H>Qué contratas</H>
            <P>
              Una suscripción a {site}: acceso a todos los cursos, a las clases en directo y sus grabaciones, a la comunidad y al juego, mientras la
              suscripción esté activa. El contenido va creciendo y puede cambiar con el tiempo.
            </P>
            <H>Precio y cobro</H>
            <P>
              El precio es el que ves al apuntarte (mensual o anual), con los impuestos que correspondan. Se cobra por adelantado con tarjeta a través de
              Stripe, y se renueva sola cada mes o cada año, el mismo día en que te apuntaste, hasta que la canceles. Stripe te manda el recibo por email.
            </P>
            <H>Garantía de 7 días</H>
            <P>
              Tienes 7 días, contados desde tu primer pago, para probar la escuela. Si no te gusta, dínoslo dentro de esos 7 días, {contact}, y te
              devolvemos todo el dinero en la misma tarjeta, sin preguntas. Al devolvértelo se cierra la suscripción. Vale para el plan mensual y para
              el anual, una vez por persona.
            </P>
            <H>Cancelar</H>
            <P>
              Puedes cancelar cuando quieras desde tu foto → «Mi suscripción» → «Gestionar mi suscripción», en dos clics y sin dar explicaciones. Sigues
              teniendo acceso hasta el final del periodo que ya has pagado y no se te vuelve a cobrar. Pasados los 7 días de
              garantía, lo ya pagado no se devuelve por los días que queden.
            </P>
            <H>Desistimiento</H>
            <P>
              Como el acceso a los cursos es inmediato, al apuntarte pides expresamente empezar ya y aceptas que, por eso, no se aplica el derecho de
              desistimiento de 14 días (art. 103.m de la Ley General para la Defensa de los Consumidores y Usuarios). En su lugar tienes la garantía de 7
              días de arriba.
            </P>
            <H>Si un cobro falla</H>
            <P>
              Stripe lo vuelve a intentar durante unos días y te avisa. Mientras tanto sigues entrando. Si al final no se puede cobrar, la suscripción se
              para y, cuando vuelvas a suscribirte, tu progreso, tus personajes y tu colección siguen ahí.
            </P>
            <H>Cambios de precio</H>
            <P>Si el precio cambia, te avisamos antes de que afecte a tu suscripción, y puedes cancelar si no te encaja.</P>
            <H>Uso de la cuenta</H>
            <P>La cuenta es personal: no la compartas. Si se usa para copiar o difundir el contenido, se puede cerrar sin devolver lo pagado.</P>
            <H>Contacto</H>
            <P>Para cualquier duda o problema con tu suscripción, {contact}.</P>
          </>
        )}

        {doc === "privacidad" && (
          <>
            <H>Responsable</H>
            <Owner />
            <H>Qué datos guardamos</H>
            <ul className="mt-3 list-disc space-y-1 pl-5">
              <li>Los de tu cuenta: nombre, email, contraseña (guardada cifrada, nadie puede leerla) y, si los pones, la foto, la ciudad y el móvil.</li>
              <li>Lo que haces dentro: lecciones hechas, publicaciones, comentarios, Paúntos, logros, monedas y partidas del juego.</li>
              <li>Datos técnicos para la seguridad: la dirección IP al entrar o crear la cuenta, para frenar abusos.</li>
              <li>Si abres los regalos del árbol (arboldenavidad.paumartifelip.com): tu nombre, tu email, si nos dices que ya estás en Skool y lo que te ha tocado.</li>
              <li>Si te apuntas a una clase en directo o cuentas un problema para ella (eventos.paumartifelip.com): tu nombre, tu correo, tu zona horaria y lo que escribas. El problema puede leerse en la clase, que se graba.</li>
            </ul>
            <H>Para qué y con qué base legal</H>
            <ul className="mt-3 list-disc space-y-1 pl-5">
              <li>Darte acceso a la comunidad, los cursos y el juego, guardar tu progreso y cobrar tu suscripción: porque es el servicio que contratas (art. 6.1.b RGPD).</li>
              <li>Darte los premios del árbol de regalos y contar los que has abierto: porque nos lo pides al abrirlos (art. 6.1.b RGPD).</li>
              <li>Avisarte por correo de la clase en directo a la que te apuntas: porque nos lo pides al reservar tu plaza (art. 6.1.b RGPD). Cada correo lleva un enlace para dejar de recibirlos.</li>
              <li>Proteger las cuentas y la web: interés legítimo (art. 6.1.f RGPD).</li>
              <li>Mandarte avisos por email: solo si los tienes activados en tu perfil, y los puedes quitar cuando quieras (art. 6.1.a RGPD).</li>
            </ul>
            <P>No vendemos tus datos ni los usamos para publicidad.</P>
            <H>Quién los ve</H>
            <P>
              Los demás miembros ven tu nombre, tu foto, tus publicaciones, tu nivel, tus logros y tu equipo del juego, y también tu ciudad y tu
              móvil si los has puesto en tu perfil. Tu email y tus pagos solo los ve el titular.
            </P>
            <P>Para que la web funcione usamos estos proveedores, que tratan los datos por encargo nuestro:</P>
            <ul className="mt-3 list-disc space-y-1 pl-5">
              <li>Supabase: la base de datos, en servidores de Irlanda (Unión Europea).</li>
              <li>Cloudflare: la web y los archivos subidos. Es una empresa de EE. UU. adherida al Marco de Privacidad de Datos UE-EE. UU.</li>
              <li>Stripe: los pagos y las facturas. Los datos de tu tarjeta los guarda Stripe; nosotros nunca los vemos.</li>
              <li>Resend: el envío de emails, si están activados.</li>
              <li>YouTube y Vimeo: los vídeos de algunas lecciones se ven con su reproductor.</li>
            </ul>
            <H>Cuánto tiempo</H>
            <P>
              Mientras seas miembro. Si te das de baja, borramos tu cuenta, tu progreso y tus publicaciones. Las facturas, si las hay, se guardan el
              tiempo que manda la ley (6 años). Los datos del árbol de regalos se guardan como mucho un año.
            </P>
            <H>Tus derechos</H>
            <P>
              Puedes pedir ver, corregir o borrar tus datos, llevártelos, limitar su uso u oponerte, {contact}. Si crees que no los tratamos bien,
              puedes reclamar ante la Agencia Española de Protección de Datos (aepd.es).
            </P>
            <H>Edad</H>
            <P>La comunidad es para mayores de 14 años. Para pagar una suscripción hay que ser mayor de edad.</P>
          </>
        )}

        {doc === "cookies" && (
          <>
            <P>
              Esta web no usa cookies de publicidad ni de analítica. Solo usa lo imprescindible para funcionar, que según la ley no necesita que lo
              aceptes (art. 22.2 LSSI):
            </P>
            <ul className="mt-3 list-disc space-y-1 pl-5">
              <li>
                <b>__Host-session</b>: mantiene tu sesión abierta. Dura 30 días y se renueva mientras entres.
              </li>
              <li>
                <b>ruleta</b>: solo en el árbol de regalos, recuerda qué regalos has abierto y qué te ha tocado. Dura 1 año.
              </li>
              <li>
                Almacenamiento del navegador: recuerda en tu propio dispositivo tu perfil para entrar más rápido, el sonido y por dónde vas en los
                vídeos. No sale de tu dispositivo.
              </li>
            </ul>
            <P>
              Los vídeos de YouTube se cargan en su modo de privacidad mejorada (youtube-nocookie.com). Al darle al play, YouTube o Vimeo pueden
              guardar sus propias cookies; las controlan ellos según sus políticas.
            </P>
            <P>Puedes borrar las cookies desde los ajustes de tu navegador; si lo haces, tendrás que volver a entrar.</P>
          </>
        )}

      </article>
      <h2 className="mb-2 mt-8 px-5 text-[16px] text-[#6b7080] max-sm:px-4">Otros textos legales</h2>
      <nav className="divide-y divide-black/[.07] overflow-hidden rounded-[28px] bg-white max-sm:rounded-[24px]">
        {(Object.keys(DOCS) as Doc[])
          .filter((d) => d !== doc)
          .map((d) => (
            <Link key={d} href={`/legal/${d}`} className="flex min-h-[60px] items-center gap-3 px-5 text-[17px] text-ink hover:bg-black/[.02] max-sm:px-4">
              <span className="flex-1">{DOCS[d]}</span>
              <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0 text-[#c7c7cc]" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="m9.5 6 6 6-6 6" /></svg>
            </Link>
          ))}
      </nav>
    </main>
    </LegalFrame>
  );
}
