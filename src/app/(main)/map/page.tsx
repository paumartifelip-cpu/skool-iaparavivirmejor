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
          <span className="text-[16px] text-[#6b7080] max-sm:hidden">
            {pins.length} de {members.length} en el mapa
          </span>
          <Link href="/perfil#ubicacion" className="inline-flex min-h-12 items-center justify-center rounded-full bg-[#ff6a1a] px-6 text-[17px] font-semibold text-white hover:bg-[#f25c0c] max-sm:w-full">
            {mine ? "Cambiar mi ubicación" : "Ponme en el mapa"}
          </Link>
        </div>
      </PageTitle>
      </div>
      {/* En el móvil el mapa cabe en la pantalla, sin bajar */}
      <div className="overflow-hidden rounded-[28px] bg-white p-2 max-sm:rounded-[24px] max-sm:[&>div]:!h-[max(240px,calc(100dvh-340px))] [&>div]:overflow-hidden [&>div]:rounded-[22px]">
        <MapClient pins={pins} />
      </div>
      <p className="px-5 text-[15px] text-[#6b7080] max-sm:hidden">Solo se muestra la ubicación aproximada que cada miembro elige en su perfil.</p>
    </div>
  );
}
