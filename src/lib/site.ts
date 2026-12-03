import "server-only";
import { headers } from "next/headers";

/** Dirección pública de la web (para enlaces de compartir). Usa NEXT_PUBLIC_SITE_URL si está definida. */
export async function siteUrl(): Promise<string> {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

/** "2026-12-02 17:24:00" (UTC) -> "2 de diciembre de 2026" */
export function formatDate(sqlDate: string): string {
  const d = new Date(sqlDate.replace(" ", "T") + "Z");
  return d.toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Madrid" });
}
