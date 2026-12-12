import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getCommunity } from "@/lib/courses/queries";
import { LEGAL } from "@/lib/legal";

const DOCS = {
  aviso: "Aviso legal",
  privacidad: "Política de privacidad",
  cookies: "Política de cookies",
} as const;
type Doc = keyof typeof DOCS;

export async function generateMetadata({ params }: { params: Promise<{ doc: string }> }): Promise<Metadata> {
  const { doc } = await params;
  return { title: DOCS[doc as Doc] ?? "Legal", robots: { index: false } };
}

const H = ({ children }: { children: React.ReactNode }) => <h2 className="mt-8 text-[19px] font-semibold text-[#1d1d1f]">{children}</h2>;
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
    <main className="min-h-screen bg-[#f5f5f7] px-5 py-10 text-[15px] leading-relaxed text-[#424245]">
      <article className="mx-auto max-w-[720px] rounded-3xl bg-white p-7 shadow-sm ring-1 ring-black/5 sm:p-10">
        <Link href="/" className="text-[14px] font-medium text-[#0a72ef] hover:underline">
          ‹ {site}
        </Link>
        <h1 className="mt-4 text-[30px] font-semibold tracking-tight text-[#1d1d1f]">{DOCS[doc as Doc]}</h1>
        <p className="mt-1 text-[13px] text-[#86868b]">Última actualización: {LEGAL.updated}</p>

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

        {doc === "privacidad" && (
          <>
            <H>Responsable</H>
            <Owner />
            <H>Qué datos guardamos</H>
            <ul className="mt-3 list-disc space-y-1 pl-5">
              <li>Los de tu cuenta: nombre, email, contraseña (guardada cifrada, nadie puede leerla) y la foto si la pones.</li>
              <li>Lo que haces dentro: lecciones hechas, publicaciones, comentarios, Paúntos, logros, monedas y partidas del juego.</li>
              <li>Datos técnicos para la seguridad: la dirección IP al entrar o crear la cuenta, para frenar abusos.</li>
            </ul>
            <H>Para qué y con qué base legal</H>
            <ul className="mt-3 list-disc space-y-1 pl-5">
              <li>Darte acceso a la comunidad, los cursos y el juego, y guardar tu progreso: porque es el servicio que pides (art. 6.1.b RGPD).</li>
              <li>Proteger las cuentas y la web: interés legítimo (art. 6.1.f RGPD).</li>
              <li>Mandarte avisos por email: solo si los tienes activados en tu perfil, y los puedes quitar cuando quieras (art. 6.1.a RGPD).</li>
            </ul>
            <P>No vendemos tus datos ni los usamos para publicidad.</P>
            <H>Quién los ve</H>
            <P>
              Los demás miembros ven tu nombre, tu foto, tus publicaciones, tu nivel, tus logros y tu equipo del juego. Tu email solo lo ve el
              titular.
            </P>
            <P>Para que la web funcione usamos estos proveedores, que tratan los datos por encargo nuestro:</P>
            <ul className="mt-3 list-disc space-y-1 pl-5">
              <li>Supabase: la base de datos, en servidores de Irlanda (Unión Europea).</li>
              <li>Cloudflare: la web y los archivos subidos. Es una empresa de EE. UU. adherida al Marco de Privacidad de Datos UE-EE. UU.</li>
              <li>Resend: el envío de emails, si están activados.</li>
              <li>YouTube y Vimeo: los vídeos de algunas lecciones se ven con su reproductor.</li>
            </ul>
            <H>Cuánto tiempo</H>
            <P>
              Mientras seas miembro. Si te das de baja, borramos tu cuenta, tu progreso y tus publicaciones. Las facturas, si las hay, se guardan el
              tiempo que manda la ley (6 años).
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

        <nav className="mt-10 flex flex-wrap gap-4 border-t border-black/5 pt-5 text-[14px]">
          {(Object.keys(DOCS) as Doc[])
            .filter((d) => d !== doc)
            .map((d) => (
              <Link key={d} href={`/legal/${d}`} className="font-medium text-[#0a72ef] hover:underline">
                {DOCS[d]}
              </Link>
            ))}
        </nav>
      </article>
    </main>
  );
}
