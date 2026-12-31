import type { Metadata, Viewport } from "next";
import { connection } from "next/server";
import { spainDay, spainTime } from "@/lib/community/live-share";
import { evento, EVENTOS_URL, horarios } from "@/lib/eventos/datos";
import Clase from "./Clase";
import "./eventos.css";

export const viewport: Viewport = { themeColor: "#f2f2f6", width: "device-width", initialScale: 1, viewportFit: "cover" };

export async function generateMetadata(): Promise<Metadata> {
  await connection();
  const e = await evento();
  const title = e?.title ?? "Clases en directo con Pau Martí";
  const description = e ? `${spainDay(e.start)}, ${spainTime(e.start)} (hora de España). Toca para apuntarla en tu calendario.` : "Muy pronto, la próxima clase.";
  const images = e ? [{ url: e.image ?? `/imagen?v=${e.id}-${e.start}`, width: 1200, height: 630, alt: title }] : [];
  return { metadataBase: new URL(EVENTOS_URL), title, description, robots: { index: false, follow: false }, openGraph: { title, description, locale: "es_ES", type: "website", images }, twitter: { card: "summary_large_image", title, description, images } };
}

export default async function EventosPage() {
  await connection();
  const e = await evento();
  return (
    <div className="ev">
      <p className="ev-brand">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/icon.png" alt="" width={36} height={36} />
        Clases en directo con Pau Martí
      </p>
      {e ? (
        <Clase e={e} now={Date.now()} hours={horarios(e.start)} spain={`${spainDay(e.start)}, ${spainTime(e.start)}`} /> // eslint-disable-line react-hooks/purity
      ) : (
        <main className="ev-main"><h1>Muy pronto</h1><p className="ev-lead">Aquí saldrá la próxima clase en directo.</p></main>
      )}
    </div>
  );
}
