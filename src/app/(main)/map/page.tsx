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
      <PageTitle eyebrow="Miembros" title="Mapa de la comunidad">
        <div className="flex items-center gap-3">
          <span className="text-[15px] text-mute">
            {pins.length} de {members.length} en el mapa
          </span>
          <Link href="/perfil#ubicacion" className="rounded-full bg-ink text-white px-4 py-2.5 text-sm font-semibold hover:bg-ink/85">
            {mine ? "Cambiar mi ubicación" : "📍 Ponme en el mapa"}
          </Link>
        </div>
      </PageTitle>
      <MapClient pins={pins} />
      <p className="text-xs text-mute">Solo se muestra la ubicación aproximada que cada miembro elige en su perfil.</p>
    </div>
  );
}
