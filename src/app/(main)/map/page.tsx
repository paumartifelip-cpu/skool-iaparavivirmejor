import Link from "next/link";
import MembersSwitch from "@/components/members/MembersSwitch";
import MapClient from "@/components/map/MapClient";
import PageTitle from "@/components/layout/PageTitle";
import { requireUser } from "@/lib/auth/auth";
import { listMembers } from "@/lib/community/social";

export default async function MapPage() {
  const user = await requireUser();
  const members = await listMembers();
  const pins = members
    .filter((m) => m.lat !== null && m.lng !== null)
    .map((m) => ({ id: m.id, name: m.name, avatar: m.avatar, location: m.location, lat: m.lat!, lng: m.lng!, me: m.id === user.id }));
  const mine = pins.some((p) => p.me);
  return (
    <div className="space-y-4">
      <MembersSwitch on="map" />
      {/* En el móvil el título sobra: ya lo dice la pestaña «Mapa» */}
      <div className="max-sm:[&_h1]:sr-only">
      <PageTitle eyebrow="Miembros" title="Mapa de la comunidad">
        <div className="flex items-center gap-3 max-sm:w-full">
          <span className="text-[15px] text-mute max-sm:hidden">
            {pins.length} de {members.length} en el mapa
          </span>
          <Link href="/perfil#ubicacion" className="rounded-full bg-ink text-white px-4 py-2.5 max-sm:grid max-sm:min-h-14 max-sm:w-full max-sm:place-items-center max-sm:bg-[#0071e3] max-sm:text-[18px] text-sm font-semibold hover:bg-ink/85">
            {mine ? "Cambiar mi ubicación" : "📍 Ponme en el mapa"}
          </Link>
        </div>
      </PageTitle>
      </div>
      {/* En el móvil el mapa cabe en la pantalla, sin bajar */}
      <div className="max-sm:[&>div]:!h-[max(240px,calc(100dvh-340px))]">
        <MapClient pins={pins} />
      </div>
      <p className="text-xs text-mute max-sm:hidden">Solo se muestra la ubicación aproximada que cada miembro elige en su perfil.</p>
    </div>
  );
}
