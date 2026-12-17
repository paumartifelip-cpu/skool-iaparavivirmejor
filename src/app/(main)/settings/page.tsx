import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/auth";
import { recentAudit } from "@/lib/auth/audit";
import { getCommunity } from "@/lib/courses/queries";
import SettingsForm from "./SettingsForm";
import MobileHead, { DeskHead } from "@/components/ui/MobileHead";
import AboutEditor from "@/components/about/AboutEditor";

const LABEL: Record<string, string> = {
  login: "Inicio de sesión",
  "login-bloqueado": "Acceso bloqueado (5 contraseñas mal)",
  "cambio-contraseña": "Cambió su contraseña",
  "cerrar-dispositivo": "Cerró la sesión en otro dispositivo",
  "cerrar-otros-dispositivos": "Cerró la sesión en todos sus otros dispositivos",
  "nueva-contraseña-miembro": "Puso una contraseña nueva a",
  "borrar-curso": "Borró el curso",
  "borrar-modulo": "Borró el módulo",
  "borrar-leccion": "Borró la lección",
  "borrar-publicacion-ajena": "Borró una publicación de otro",
  "añadir-miembro": "Añadió al miembro",
  "eliminar-miembro": "Eliminó al miembro",
  "hacer-admin": "Hizo admin a",
  "quitar-admin": "Quitó de admin a",
  "regalar-cromo": "Regaló un cromo",
};

export default async function SettingsPage() {
  const user = await requireUser();
  if (user.role !== "admin") redirect("/inicio");
  const [log, community] = await Promise.all([recentAudit(60), getCommunity()]);
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <MobileHead eyebrow="Administración" title="Ajustes" />
      <DeskHead eyebrow="Administración" title="Ajustes de la comunidad" />
      <div className="rounded-[28px] bg-white p-8 max-sm:rounded-[24px] max-sm:p-5">
        <SettingsForm community={community} />
      </div>

      {/* Lo que antes se editaba en «Acerca de la escuela» (quitada): la portada que ven los visitantes en /unete */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-[28px] bg-white p-8 max-sm:rounded-[24px] max-sm:p-5">
        <div className="min-w-0 flex-1">
          <h2 className="text-xl font-bold">Portada pública</h2>
          <p className="mt-1 text-[15px] text-mute">
            Lo que ven quienes todavía no son alumnos en <a href="/unete" className="underline">/unete</a>: frase, precio, vídeo o imagen y todo lo que incluye.
          </p>
        </div>
        <AboutEditor c={community} />
      </section>

      <section className="rounded-[28px] bg-white p-8 max-sm:rounded-[24px] max-sm:p-5">
        <h2 className="text-xl font-bold">Registro de seguridad</h2>
        <p className="mt-1 text-[14px] text-mute">
          Inicios de sesión, cambios de contraseña y acciones importantes de los administradores (últimos 180 días). Si ves
          algo que no reconoces, cambia tu contraseña: se cerrará la sesión en todos los demás dispositivos.
        </p>
        {log.length === 0 ? (
          <p className="mt-5 text-[14px] text-mute">Todavía no hay nada registrado.</p>
        ) : (
          <ul className="mt-5 divide-y divide-line text-[14px]">
            {log.map((e, i) => (
              <li key={i} className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 py-2.5">
                <span className="w-[118px] shrink-0 tabular-nums text-mute">{new Date(e.at.replace(" ", "T") + "Z").toLocaleString("es-ES", {
                    timeZone: "Europe/Madrid",
                    day: "2-digit",
                    month: "2-digit",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}</span>
                <span className="font-medium">{e.user_name ?? "—"}</span>
                <span className="text-ink-2">
                  {LABEL[e.action] ?? e.action} {e.detail && <b className="font-medium text-ink">{e.detail}</b>}
                </span>
                {e.ip && e.ip !== "local" && <span className="ml-auto text-[12px] text-mute">IP {e.ip}</span>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
