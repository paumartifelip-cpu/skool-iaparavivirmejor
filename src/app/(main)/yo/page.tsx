import Link from "next/link";
import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/auth";
import { isStudyMode } from "@/lib/courses/view";
import { logoutAction } from "@/lib/courses/actions";
import { xpOf } from "@/lib/game/game-rank";
import { levelLabel, levelOf } from "@/lib/game/vm-rules";
import { FRAMES, type FrameId } from "@/lib/game/game-rules";
import { initial } from "@/lib/core/initial";
import { MENU_TABS } from "@/components/layout/tabs";
import { tabDots } from "@/components/layout/Header";
import { ROW, YO_ICONS } from "./Iconos";
import { AprendesFila, Grupo, InstalarFila, RecorridoFila, SonidosFila, Volver } from "./YoParts";

export const metadata: Metadata = { title: "Tú" };

/** Lo que no cabe en la barra de abajo, con su icono fino. */
const TAB_ICON: Record<string, keyof typeof YO_ICONS> = {
  "/album": "album",
  "/juego/objetivos": "objetivos",
  "/calendar": "calendario",
  "/members": "miembros",
};

/**
 * Tu página (móvil): al tocar tu foto, arriba, se abre esta página entera en lugar de una ventanita.
 * Las mismas opciones y acciones que el menú desplegable del ordenador (UserMenu), en listas sin cajas como Gemini.
 */
export default async function YoPage() {
  const user = await requireUser();
  const [study, dots] = await Promise.all([isStudyMode(), tabDots(user)]);
  const level = study ? null : levelOf(await xpOf(user.id));
  const ring = study ? undefined : FRAMES[(user.frame ?? "") as FrameId]?.ring;
  const fila = (href: string, icon: keyof typeof YO_ICONS, label: string, dot = false) => (
    <li key={href}>
      <Link href={href} className={ROW}>
        {YO_ICONS[icon]}
        <span className="flex-1">{label}</span>
        {dot && <span className="h-2.5 w-2.5 rounded-full bg-[#ff3b30]" aria-label="novedades" />}
      </Link>
    </li>
  );
  return (
    <div className="mx-auto max-w-[520px] pb-4">
      <Volver />
      <div className="flex flex-col items-center pt-1 text-center">
        <span
          className="block h-24 w-24 overflow-hidden rounded-full bg-[#f3d2b3] text-[40px] font-extrabold text-[#5a3418] [&>img]:rounded-full"
          style={ring ? { padding: 4, background: ring } : undefined}
        >
          {user.avatar ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={user.avatar} alt="" className="h-full w-full object-cover" />
          ) : (
            <span className="grid h-full w-full place-items-center rounded-full bg-[#f3d2b3]">{initial(user.name)}</span>
          )}
        </span>
        <h1 className="mt-3 text-[24px] font-bold leading-tight tracking-[-0.02em]">{user.name}</h1>
        <p className="mt-0.5 text-[16px] text-[#8e8e93]">{level ? levelLabel(level) : "Modo Master"}</p>
      </div>

      <ul className="mt-6">{fila("/search", "buscar", "Buscar")}</ul>

      {!study && (
        <Grupo title="Tus cosas">
          {MENU_TABS.map((t) => (
            <li key={t.href} data-tour={t.href}>
              <Link href={t.href} className={ROW}>
                {YO_ICONS[TAB_ICON[t.href] ?? "objetivos"]}
                <span className="flex-1">{t.label}</span>
                {dots.includes(t.href) && <span className="h-2.5 w-2.5 rounded-full bg-[#ff3b30]" aria-label="novedades" />}
              </Link>
            </li>
          ))}
        </Grupo>
      )}

      <Grupo title="Tu cuenta">
        {fila("/perfil", "perfil", "Mi perfil")}
        {fila("/suscripcion", "suscripcion", "Mi suscripción")}
        <InstalarFila />
      </Grupo>

      <Grupo title="Ayuda">
        <RecorridoFila />
        {fila("/about", "acerca", "Acerca de la escuela")}
      </Grupo>

      <Grupo title="Ajustes">
        <SonidosFila />
        <AprendesFila studyMode={study} />
      </Grupo>

      {user.role === "admin" && <Grupo title="Administrador">{fila("/settings", "ajustes", "Ajustes de la comunidad")}</Grupo>}

      <form action={logoutAction} className="mt-8 border-t border-[#e5e5ea] pt-2">
        <button className={`${ROW} !text-[#ff3b30] [&>svg]:!text-[#ff3b30]`}>
          {YO_ICONS.salir}
          Cerrar sesión
        </button>
      </form>
    </div>
  );
}
