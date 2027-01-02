"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { initial } from "@/lib/core/initial";
import type { Pin } from "./LeafletMap";
import { paisDe, type Pais } from "./paises";

const FACE = 54;
const plural = (n: number) => `${n} ${n === 1 ? "persona" : "personas"}`;
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Del naranja claro al fuerte, según la gente que hay. */
const tone = (n: number, max: number) => {
  const t = Math.sqrt(n / max);
  return `rgb(${[[255, 232], [217, 102], [192, 31]].map(([a, b]) => Math.round(a + (b - a) * t)).join(",")})`;
};

function pinIcon(group: Pin[]) {
  // Si tú estás en el grupo, sale tu cara; si no, mejor una con foto
  const p = group.find((x) => x.me) ?? group.find((x) => x.avatar) ?? group[0];
  const el = document.createElement("div");
  el.className = "map-face";
  const face = document.createElement("div");
  face.className = "map-pin" + (p.me ? " map-pin-me" : "");
  face.style.cssText = `width:${FACE}px;height:${FACE}px;font-size:20px`;
  if (p.avatar) {
    const img = document.createElement("img");
    img.src = p.avatar;
    img.alt = "";
    // El CSS de Leaflet pone las fotos de los marcadores a su tamaño real: aquí manda el círculo
    img.style.cssText = "width:100%;height:100%;object-fit:cover";
    face.appendChild(img);
  } else face.textContent = initial(p.name);
  el.appendChild(face);
  if (group.length > 1) {
    const n = document.createElement("b");
    n.textContent = String(group.length);
    el.appendChild(n);
  }
  return L.divIcon({ html: el, className: "", iconSize: [FACE, FACE], iconAnchor: [FACE / 2, FACE / 2] });
}

/**
 * El mapa de la comunidad «por países» (lo eligió Pau, 02-01-2027): los países con alumnos en color y una lista para ir a cada uno.
 * Quienes están muy juntos salen en una sola cara con un número; al tocarla, el mapa se acerca o enseña quiénes son.
 */
export default function CommunityMap({ pins }: { pins: Pin[] }) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const [paises, setPaises] = useState<Pais[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [at, setAt] = useState("");
  const [card, setCard] = useState<Pin[] | null>(null);

  useEffect(() => {
    fetch("/paises.v1.json").then((r) => (r.ok ? r.json() : Promise.reject())).then(setPaises).catch(() => setFailed(true));
  }, []);

  const groups = useMemo(() => {
    const by = new Map<string, Pin[]>();
    if (paises) for (const p of pins) { const n = paisDe(paises, p.lat, p.lng); by.set(n, [...(by.get(n) ?? []), p]); }
    return [...by].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0], "es"));
  }, [paises, pins]);

  const fly = (list: Pin[], maxZoom: number) => {
    if (!list.length) return;
    map.current?.flyToBounds(L.latLngBounds(list.map((p) => [p.lat, p.lng])), { padding: [70, 70], maxZoom, duration: 0.7, animate: !calm() });
  };

  useEffect(() => {
    if (!box.current || !paises) return;
    const m = L.map(box.current, { zoomControl: false, attributionControl: false, zoomSnap: 0.25, zoomDelta: 1, minZoom: 1, maxZoom: 11, maxBounds: [[-80, -230], [86, 230]], maxBoundsViscosity: 0.8 });
    L.control.zoom({ position: "bottomright", zoomInTitle: "Acercar", zoomOutTitle: "Alejar" }).addTo(m);
    const count = new Map(groups.map(([n, g]) => [n, g.length]));
    const max = Math.max(1, ...count.values());
    const canvas = L.canvas({ padding: 0.6 });
    for (const c of paises) {
      const n = count.get(c.n) ?? 0;
      L.polygon(c.g.map((poly) => poly.map((ring) => ring.map(([x, y]) => [y, x] as [number, number]))), { renderer: canvas, interactive: false, color: "#b3c2d8", weight: 1, fillColor: n ? tone(n, max) : "#fff", fillOpacity: 1 }).addTo(m);
    }
    const layer = L.layerGroup().addTo(m);
    const draw = () => {
      layer.clearLayers();
      const sets: { x: number; y: number; list: Pin[] }[] = [];
      for (const p of pins) {
        const { x, y } = m.project([p.lat, p.lng]);
        const near = sets.find((s) => Math.hypot(s.x - x, s.y - y) < FACE * 0.95);
        if (near) near.list.push(p);
        else sets.push({ x, y, list: [p] });
      }
      for (const { list } of sets) {
        const label = list.length > 1 ? `${plural(list.length)}: ${list.slice(0, 3).map((p) => p.name).join(", ")}` : list[0].name;
        L.marker([list[0].lat, list[0].lng], { icon: pinIcon(list), alt: label, title: label, riseOnHover: true })
          .on("click", () => {
            const box = L.latLngBounds(list.map((p) => [p.lat, p.lng]));
            // Mismo sitio o ya muy cerca: no hay nada que separar, se enseña quiénes son
            if (list.length === 1 || m.getZoom() >= 9 || m.distance(box.getNorthWest(), box.getSouthEast()) < 5000) setCard(list);
            else { setCard(null); m.flyToBounds(box, { padding: [70, 70], maxZoom: 10, duration: 0.7, animate: !calm() }); }
          })
          .addTo(layer);
      }
    };
    m.on("zoomend", draw).on("click", () => setCard(null));
    if (pins.length) m.fitBounds(L.latLngBounds(pins.map((p) => [p.lat, p.lng])), { padding: [50, 50], maxZoom: 5 });
    else m.setView([25, -40], 2);
    draw();
    map.current = m;
    const ro = new ResizeObserver(() => m.invalidateSize());
    ro.observe(box.current);
    return () => { ro.disconnect(); m.remove(); map.current = null; };
  }, [paises, groups, pins]);

  const go = (name: string, list: Pin[]) => { setAt(name); setCard(null); fly(list, name ? 6 : 5); };
  const item = (on: boolean) => `flex min-h-12 flex-none items-center gap-3 whitespace-nowrap rounded-[18px] px-4 text-left text-[17px] font-semibold ${on ? "bg-[#14161f] text-white" : "hover:bg-page"}`;

  return (
    <div className="flex flex-col gap-2 sm:flex-row">
      <div className="relative isolate h-[max(360px,calc(100dvh-400px))] min-w-0 overflow-hidden rounded-[22px] bg-[#e6eef8] sm:h-[max(460px,calc(100dvh-270px))] sm:flex-1">
        <div ref={box} className="community-map h-full w-full !bg-[#e6eef8]" />
        {!paises && <p role="status" className="absolute inset-0 grid place-items-center px-6 text-center text-[17px] font-semibold text-[#4a5163]">{failed ? "No se ha podido cargar el mapa. Recarga la página." : "Cargando el mapa…"}</p>}
        {card && (
          <div role="dialog" aria-label={card.length > 1 ? plural(card.length) : card[0].name} className="absolute inset-x-3 bottom-3 z-[1100] mx-auto max-h-[calc(100%-24px)] max-w-[380px] overflow-auto rounded-[24px] bg-white p-4 shadow-[0_16px_50px_rgba(5,10,40,.35)]">
            {card.length > 1 && <p className="mb-1 px-1 text-[20px] font-bold">{plural(card.length)}</p>}
            <ul>
              {card.map((p) => (
                <li key={p.id}>
                  <Link href={`/members/${p.id}`} className="flex min-h-16 items-center gap-3 rounded-[18px] p-1.5 hover:bg-page">
                    <span className="grid h-[52px] w-[52px] flex-none place-items-center overflow-hidden rounded-full bg-[#ececf0] text-[20px] font-bold">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      {p.avatar ? <img src={p.avatar} alt="" className="h-full w-full object-cover" /> : initial(p.name)}
                    </span>
                    <span className="min-w-0 flex-1"><b className="block truncate text-[18px]">{p.name}{p.me ? " (tú)" : ""}</b>{p.location && <span className="block truncate text-[16px] text-[#5b6070]">{p.location}</span>}</span>
                    <span aria-hidden className="pr-1 text-[22px] text-[#5b6070]">›</span>
                  </Link>
                </li>
              ))}
            </ul>
            <button type="button" onClick={() => setCard(null)} className="mt-2 min-h-12 w-full rounded-full bg-page text-[17px] font-semibold">Cerrar</button>
          </div>
        )}
      </div>
      {groups.length > 0 && (
        <div role="group" aria-label="Ir a un país" className="flex gap-1 overflow-auto [scrollbar-width:none] sm:max-h-[max(460px,calc(100dvh-270px))] sm:w-[230px] sm:flex-none sm:flex-col">
          <button type="button" aria-pressed={!at} onClick={() => go("", pins)} className={item(!at)}>Ver todo</button>
          {groups.map(([name, list]) => (
            <button key={name} type="button" aria-pressed={at === name} onClick={() => go(name, list)} className={item(at === name)}>
              <span className="truncate">{name}</span><span className="ml-auto rounded-full bg-[#ffe3d1] px-2.5 py-0.5 text-[16px] text-[#8f2d05]">{list.length}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
