import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import CopyText from "@/components/ui/CopyText";
import Cromo from "@/components/rewards/Cromo";
import PrintButton from "@/components/ui/PrintButton";
import PublicShell from "@/components/layout/PublicShell";
import { getCurrentUser } from "@/lib/auth/auth";
import { getOwnerName, getUnlocked } from "@/lib/rewards/cards";
import { getCommunity, getCourse, getCourseTree } from "@/lib/courses/queries";
import { formatDate, siteUrl } from "@/lib/core/site";
import { formalTitle } from "@/lib/core/text";
import Cover from "@/components/ui/Cover";

/** Nombre limpio del curso para el certificado y LinkedIn (sin emojis ni numeración). */
async function certName(c: { course_id: string | null; course_title: string | null; name: string }) {
  const course = c.course_id ? await getCourse(c.course_id) : undefined;
  return course ? course.formal_title || formalTitle(course.title) : c.name;
}

export async function generateMetadata({ params }: PageProps<"/certificado/[id]">): Promise<Metadata> {
  const c = await getUnlocked((await params).id);
  if (!c?.course_id || !c.earned_at) return {};
  const title = `Certificado: ${await certName(c)} — ${c.user_name}`;
  const description = `${c.user_name} ha completado el curso «${await certName(c)}» en ${(await getCommunity()).name}.`;
  return { title, description, openGraph: { title, description }, twitter: { card: "summary_large_image", title, description } };
}

export default async function CertificatePage({ params }: PageProps<"/certificado/[id]">) {
  const c = await getUnlocked((await params).id);
  if (!c || !c.course_id || !c.earned_at) notFound();
  const me = await getCurrentUser();
  const isOwner = me?.id === c.user_id;
  const community = await getCommunity();
  const owner = await getOwnerName();
  const url = `${await siteUrl()}/certificado/${c.unlocked_id}`;
  const issued = new Date(c.earned_at.replace(" ", "T") + "Z");
  const course = c.course_id ? await getCourse(c.course_id) : undefined;
  const courseName = await certName(c);

  const linkedInAdd =
    "https://www.linkedin.com/profile/add?" +
    new URLSearchParams({
      startTask: "CERTIFICATION_NAME",
      name: courseName,
      organizationName: community.name,
      issueYear: String(issued.getUTCFullYear()),
      issueMonth: String(issued.getUTCMonth() + 1),
      certUrl: url,
      certId: c.unlocked_id.toUpperCase(),
    });
  // «?v=2»: LinkedIn recuerda unos días la vista previa de cada enlace, y la de antes salía vacía
  const linkedInShare = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(`${url}?v=2`)}`;
  const episodes = c.course_id ? (await getCourseTree(c.course_id, false)).reduce((n, m) => n + m.lessons.length, 0) : 0;
  const post = [
    `🎓 ¡Nuevo certificado! He completado «${courseName}» en ${community.name}${owner && !community.name.includes(owner) ? `, con ${owner}` : ""}.`,
    episodes > 1 ? `${episodes} episodios aprendiendo a usar la inteligencia artificial de forma práctica, para trabajar y vivir mejor.` : "Aprendiendo a usar la inteligencia artificial de forma práctica, para trabajar y vivir mejor.",
    `Aquí puedes ver mi certificado: ${url}`,
    "#IA #InteligenciaArtificial #FormaciónContinua",
  ].join("\n\n");
  const btn = "flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-bold";

  return (
    <PublicShell>
      {isOwner && (
        <div className="mb-6 flex flex-wrap items-center justify-center gap-2 print:hidden">
          <a href={linkedInAdd} target="_blank" rel="noopener noreferrer" className={`${btn} bg-[#0A66C2] text-white hover:brightness-110`}>
            in · Añadir a mi perfil de LinkedIn
          </a>
          <a href={linkedInShare} target="_blank" rel="noopener noreferrer" className={`${btn} border border-line bg-white hover:bg-page`}>
            Compartir en LinkedIn
          </a>
          <PrintButton className={`${btn} border border-line bg-white hover:bg-page`}>⬇ Descargar PDF</PrintButton>
        </div>
      )}
      {isOwner && (
        <div className="mx-auto mb-8 max-w-[640px] print:hidden">
          <CopyText label="Texto para tu publicación (cópialo y pégalo al compartir en LinkedIn)" text={post} />
        </div>
      )}

      <article className="certificate mx-auto aspect-[1.414] w-full max-w-[1000px] overflow-hidden rounded-[18px] bg-white p-[2.2%] shadow-[0_10px_40px_rgba(0,0,0,.08)] print:max-w-none print:rounded-none print:shadow-none">
        <div className="relative flex h-full w-full rounded-[12px] border-[3px] border-[#e6c46b] p-[4%]" style={{ background: "radial-gradient(circle at 100% 0%, #fff6d8 0%, transparent 45%), radial-gradient(circle at 0% 100%, #f1e9ff 0%, transparent 40%)" }}>
          <div className="absolute inset-[10px] rounded-[8px] border border-[#e6c46b]/50" />

          <div className="relative flex min-w-0 flex-1 flex-col">
            <div className="flex items-center gap-3">
              {community.avatar && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={community.avatar} alt="" className="h-[clamp(32px,5vw,52px)] w-[clamp(32px,5vw,52px)] rounded-xl object-cover" />
              )}
              <span className="text-[clamp(12px,1.6vw,18px)] font-bold">{community.name}</span>
            </div>

            <div className="my-auto">
              <p className="text-[clamp(10px,1.3vw,14px)] font-bold uppercase tracking-[0.3em] text-[#b8740b]">Certificado de finalización</p>
              <p className="mt-[3%] text-[clamp(11px,1.5vw,17px)] text-ink-2">Se otorga a</p>
              <h1 className="mt-1 text-[clamp(26px,5vw,58px)] font-bold leading-[1.05]">{c.user_name}</h1>
              <p className="mt-[3%] text-[clamp(11px,1.5vw,17px)] text-ink-2">por completar con éxito el curso</p>
              <h2 className="mt-1 text-[clamp(18px,3vw,34px)] font-bold leading-tight">{courseName}</h2>
            </div>

            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <div className="font-[cursive] text-[clamp(20px,3vw,34px)] leading-none text-ink">{owner}</div>
                <div className="mt-1 w-[clamp(120px,18vw,200px)] border-t border-ink/40 pt-1 text-[clamp(9px,1.1vw,12px)] text-mute">
                  {owner}, fundador de {community.name}
                </div>
              </div>
              <div className="text-right text-[clamp(9px,1.1vw,12px)] text-mute">
                <div>Emitido el {formatDate(c.earned_at)}</div>
                <div>ID de verificación: {c.unlocked_id.toUpperCase()}</div>
              </div>
            </div>
          </div>

          <div className="relative ml-[4%] hidden w-[26%] shrink-0 items-center sm:flex">
            <div className="w-full">
              <Cromo size="md" interactive={false} card={{ ...c, subtitle: courseName }} />
            </div>
          </div>
        </div>
      </article>

      <p className="mt-6 text-center text-sm text-mute print:hidden">
        Este certificado es verificable en esta misma dirección: <span className="font-medium text-ink-2">{url}</span>
      </p>

      {/* Quien llega desde LinkedIn: invitación a aprender lo mismo. */}
      {!me && (
        <section className="mx-auto mt-10 flex max-w-[760px] flex-col items-center gap-5 overflow-hidden rounded-2xl border border-line bg-white p-6 text-center shadow-[0_10px_40px_rgba(0,0,0,.06)] sm:flex-row sm:text-left print:hidden">
          {course && <Cover src={course.cover} title={course.title} size="sm" className="aspect-[1.87] w-full max-w-[220px] shrink-0 rounded-xl" />}
          <div className="flex-1">
            <p className="text-[13px] font-bold uppercase tracking-[0.2em] text-[#b8740b]">¿Quieres aprenderlo tú también?</p>
            <h2 className="mt-1 text-[22px] font-bold leading-tight">
              {c.user_name.split(" ")[0]} lo aprendió en {community.name}
            </h2>
            <p className="mt-2 text-[15px] leading-relaxed text-ink-2">
              {episodes > 1 ? `«${courseName}» tiene ${episodes} episodios` : `«${courseName}» es una de las series`} de la comunidad{owner && !community.name.includes(owner) ? ` de ${owner}` : ""}. Únete y empieza hoy.
            </p>
            <Link href="/unete" className="mt-4 inline-block rounded-full bg-ink text-white px-5 py-2.5 text-sm font-semibold hover:bg-ink/85">
              Únete a {community.name}
            </Link>
          </div>
        </section>
      )}
      {me && !isOwner && c.course_id && (
        <p className="mt-6 text-center print:hidden">
          <Link href={`/classroom/${c.course_id}`} className="font-bold underline">
            Ver la serie «{courseName}» →
          </Link>
        </p>
      )}
    </PublicShell>
  );
}
