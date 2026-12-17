import Link from "next/link";
import type { Metadata } from "next";
import { listSessions, requireUser } from "@/lib/auth/auth";
import { getMember, memberPhone } from "@/lib/community/social";
import { db } from "@/lib/core/db";
import MobileHead, { DeskHead } from "@/components/ui/MobileHead";
import DevicesCard from "./DevicesCard";
import EmailAlertsCard from "./EmailAlertsCard";
import ProfileForm, { PasswordForm } from "./ProfileForm";
import Desplegable from "./Desplegable";
import { Bolita, CARD_LIST, Chevron, ICONS, ROW, Textos } from "./Piezas";

export const metadata: Metadata = { title: "Mi perfil" };

/**
 * Mi perfil, con la estética nueva (Pau, 17-12-2026): título grande como en Inicio, tus datos en tarjetas blancas
 * y lo de la cuenta en una lista agrupada (contraseña, avisos, aparatos, suscripción). Igual en el móvil y en el ordenador.
 * Todo lo de aquí solo lo ves tú.
 */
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
  const others = sessions.filter((s) => !s.current).length;
  return (
    <div className="mx-auto max-w-[1040px]">
      <MobileHead eyebrow="Tu cuenta" title="Mi perfil" />
      <DeskHead eyebrow="Tu cuenta" title="Mi perfil" />
      <div className="grid items-start gap-6 max-sm:gap-4 lg:grid-cols-[minmax(0,1fr)_400px]">
        <ProfileForm profile={{ name: m!.name, bio: m!.bio, avatar: m!.avatar, location: m!.location, lat: m!.lat, lng: m!.lng, phone }} userId={user.id} />

        <div className="min-w-0 space-y-6 max-sm:space-y-4">
          <section aria-labelledby="cuenta-titulo">
            <h2 id="cuenta-titulo" className="mb-2 px-5 text-[15px] text-[#6b7080] max-sm:px-4">
              Tu cuenta
            </h2>
            <div className={CARD_LIST}>
              <div className={ROW}>
                <Bolita>{ICONS.arroba}</Bolita>
                <Textos title="Email para entrar" sub={user.email} />
              </div>
              {joined && (
                <div className={ROW}>
                  <Bolita>{ICONS.fecha}</Bolita>
                  <Textos title="En la escuela desde" sub={joined} />
                </div>
              )}
              <div className={ROW}>
                <Bolita>{ICONS.persona}</Bolita>
                <Textos title="Tipo de cuenta" sub={user.role === "admin" ? "Administrador" : "Alumno"} />
              </div>
              <Link prefetch={false} href="/suscripcion" className={`${ROW} hover:bg-black/[.02] active:bg-black/[.04]`}>
                <Bolita>{ICONS.tarjeta}</Bolita>
                <Textos title="Mi suscripción" sub="Pagos, facturas y baja" />
                <Chevron />
              </Link>
            </div>
            {user.role !== "admin" && <p className="mt-2 px-5 text-[15px] leading-snug text-[#8e8e93] max-sm:px-4">¿Quieres cambiar el email? Pídeselo a Pau y te lo cambia.</p>}
          </section>

          <section aria-labelledby="seguridad-titulo">
            <h2 id="seguridad-titulo" className="mb-2 px-5 text-[15px] text-[#6b7080] max-sm:px-4">
              Avisos y seguridad
            </h2>
            <div className={CARD_LIST}>
              <EmailAlertsCard enabled={(since?.email_alerts ?? 1) !== 0} />
              <Desplegable icon={ICONS.clave} title="Cambiar contraseña" sub="La de entrar en la escuela">
                <PasswordForm />
              </Desplegable>
              <Desplegable
                icon={ICONS.aparatos}
                title="Dónde tienes la sesión abierta"
                sub={others === 0 ? "Solo en este aparato" : `En ${others + 1} aparatos`}
              >
                <DevicesCard sessions={sessions} />
              </Desplegable>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
