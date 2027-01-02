"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useEffect, useRef } from "react";
import { initial } from "@/lib/core/initial";

export type Pin = { id: string; name: string; avatar: string | null; location: string | null; lat: number; lng: number; me?: boolean };

function avatarIcon(p: Pin) {
  const el = document.createElement("div");
  el.className = "map-pin" + (p.me ? " map-pin-me" : "");
  if (p.avatar) {
    const img = document.createElement("img");
    img.src = p.avatar;
    img.alt = "";
    // El CSS de Leaflet pone las fotos de los marcadores a su tamaño real (se veía solo una esquina): aquí manda el círculo
    img.style.cssText = "width:100%;height:100%;object-fit:cover";
    el.appendChild(img);
  } else {
    el.textContent = initial(p.name);
  }
  return L.divIcon({ html: el, className: "", iconSize: [40, 40], iconAnchor: [20, 20], popupAnchor: [0, -22] });
}

/**
 * Mapa con OpenStreetMap. Con `pins` muestra a los miembros; con `onPick` sirve para elegir
 * un punto (clic en el mapa) y muestra `value` como marcador.
 */
export default function LeafletMap({
  pins = [],
  onPick,
  value,
  height = 560,
}: {
  pins?: Pin[];
  onPick?: (lat: number, lng: number) => void;
  value?: { lat: number; lng: number } | null;
  height?: number;
}) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);
  const pick = useRef(onPick);
  useEffect(() => {
    pick.current = onPick;
  });

  useEffect(() => {
    if (!box.current) return;
    const m = L.map(box.current, { worldCopyJump: true, scrollWheelZoom: true }).setView([30, -20], 2);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 18,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(m);
    m.on("click", (e: L.LeafletMouseEvent) => pick.current?.(e.latlng.lat, e.latlng.lng));
    layer.current = L.layerGroup().addTo(m);
    map.current = m;
    return () => {
      m.remove();
      map.current = null;
    };
  }, []);

  // Marcadores de miembros
  const key = pins.map((p) => `${p.id}:${p.lat}:${p.lng}`).join("|");
  useEffect(() => {
    const m = map.current;
    const g = layer.current;
    if (!m || !g || onPick) return;
    g.clearLayers();
    for (const p of pins) {
      const pop = document.createElement("div");
      const a = document.createElement("a");
      a.href = `/members/${p.id}`;
      a.textContent = p.name;
      a.style.fontWeight = "700";
      pop.appendChild(a);
      if (p.location) {
        const s = document.createElement("div");
        s.textContent = p.location;
        s.style.color = "#909090";
        pop.appendChild(s);
      }
      L.marker([p.lat, p.lng], { icon: avatarIcon(p) }).bindPopup(pop).addTo(g);
    }
    if (pins.length > 1) m.fitBounds(L.latLngBounds(pins.map((p) => [p.lat, p.lng])), { padding: [60, 60], maxZoom: 6 });
    else if (pins.length === 1) m.setView([pins[0].lat, pins[0].lng], 5);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  // Marcador del selector
  useEffect(() => {
    const m = map.current;
    const g = layer.current;
    if (!m || !g || !onPick) return;
    g.clearLayers();
    if (value) {
      L.circleMarker([value.lat, value.lng], { radius: 10, color: "#0071e3", fillColor: "#0071e3", fillOpacity: 0.6 }).addTo(g);
      if (!m.getBounds().contains([value.lat, value.lng]) || m.getZoom() < 4) m.setView([value.lat, value.lng], Math.max(m.getZoom(), 5));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value?.lat, value?.lng]);

  return <div ref={box} style={{ height }} className="z-0 w-full overflow-hidden rounded-2xl border border-line" />;
}
