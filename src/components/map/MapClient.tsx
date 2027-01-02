"use client";

import dynamic from "next/dynamic";

// Leaflet necesita `window`: se carga solo en el navegador.
const LeafletMap = dynamic(() => import("./LeafletMap"), {
  ssr: false,
  loading: () => <div className="h-[560px] animate-pulse rounded-2xl border border-line bg-white" />,
});

/** El mapa de todos los miembros (página /map). El de arriba es para elegir un punto en el perfil. */
export const CommunityMap = dynamic(() => import("./CommunityMap"), {
  ssr: false,
  loading: () => <div className="h-[max(360px,calc(100dvh-400px))] animate-pulse rounded-[22px] bg-[#e6eef8] sm:h-[max(460px,calc(100dvh-270px))]" />,
});

export default LeafletMap;
