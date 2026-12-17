import Link from "next/link";
import { listSessions, requireUser } from "@/lib/auth/auth";
import { getMember, memberPhone } from "@/lib/community/social";
import { db } from "@/lib/core/db";
import { Plegable } from "@/components/game/Movil";
import PageTitle from "@/components/layout/PageTitle";
import DevicesCard from "./DevicesCard";
import EmailAlertsCard from "./EmailAlertsCard";
import ProfileForm from "./ProfileForm";

/** En el móvil, cada apartado plegado es una fila de lista sin caja, con letra normal (como en Gemini) */
const Fila = ({ children }: { children: React.ReactNode }) => <span className="font-normal [font-size:17px]">{children}</span>;

export default async function PerfilPage() {
  const user = await requireUser();
  const [m, sessions, since, phone] = await Promise.all([
    getMember(user.id),
    listSessions(user.id),
    db.prepare("SELECT created_at, email_alerts FROM users WHERE id = ?").get(user.id) as Promise<{ created_at: string; email_alerts: number } | undefined>,
    memberPhone(user.id),
  ]);
  const joined = since?.created_at
    ? new Date(since.created_at.replace(" ", "T") + (since.created_at.endsWith("Z") ? "" : "Z")).toLocaleDateString("es-ES", {
        timeZone: "Europe/Madrid",
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : null;
  return (
    // En el móvil: lo que se cambia a menudo arriba y el resto en apartados que se abren (solo cambia el orden a la vista)
    <div className="mx-auto max-w-2xl space-y-6 max-sm:flex max-sm:flex-col max-sm:gap-4 max-sm:space-y-0">
      <div className="max-sm:-order-2 max-sm:[&_h1]:sr-only">
      <PageTitle eyebrow="Tu cuenta" title="Mi perfil">
        <Link prefetch={false} href={`/members/${user.id}`} className="text-[15px] font-medium text-[#0071e3] hover:underline max-sm:inline-flex max-sm:min-h-12 max-sm:items-center">
          <span className="sm:hidden">Cómo me ven ›</span>
          <span className="max-sm:hidden">Ver mi perfil público ›</span>
        </Link>
      </PageTitle>
      </div>

      <div>
      <Plegable plain title={<Fila>Tu cuenta</Fila>}>
      <section className="rounded-2xl border border-line bg-white p-6 max-sm:p-4">
        <h2 className="text-lg font-bold max-sm:hidden">Tu cuenta</h2>
        <dl className="mt-3 divide-y divide-line text-[15px]">
          <div className="flex flex-wrap justify-between gap-x-4 gap-y-0.5 py-2.5">
            <dt className="text-mute">Email para entrar</dt>
            <dd className="font-medium">{user.email}</dd>
          </div>
          {joined && (
            <div className="flex flex-wrap justify-between gap-x-4 gap-y-0.5 py-2.5">
              <dt className="text-mute">En la escuela desde</dt>
              <dd className="font-medium">{joined}</dd>
            </div>
          )}
          <div className="flex flex-wrap justify-between gap-x-4 gap-y-0.5 py-2.5">
            <dt className="text-mute">Tipo de cuenta</dt>
            <dd className="font-medium">{user.role === "admin" ? "Administrador" : "Alumno"}</dd>
          </div>
        </dl>
        {user.role !== "admin" && <p className="mt-3 text-[13px] text-mute">¿Quieres cambiar el email? Pídeselo a Pau y te lo cambia.</p>}
      </section>
      </Plegable>
      </div>

      <ProfileForm profile={{ name: m!.name, bio: m!.bio, avatar: m!.avatar, location: m!.location, lat: m!.lat, lng: m!.lng, phone }} />
      <div>
        <Plegable plain title={<Fila>Avisos por email</Fila>}>
          <EmailAlertsCard enabled={(since?.email_alerts ?? 1) !== 0} />
        </Plegable>
      </div>
      <div>
        <Plegable plain title={<Fila>Dónde tienes la sesión abierta</Fila>}>
          <DevicesCard sessions={sessions} />
        </Plegable>
      </div>
    </div>
  );
}
