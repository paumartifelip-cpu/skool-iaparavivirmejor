import type { Metadata, Viewport } from "next";
import { ALUMNOS_URL } from "@/lib/alumnos/datos";

export const viewport: Viewport = { themeColor: "#f2f2f6", width: "device-width", initialScale: 1, viewportFit: "cover" };
export const metadata: Metadata = {
  metadataBase: new URL(ALUMNOS_URL),
  title: "Mis alumnos",
  description: "Página privada.",
  robots: { index: false, follow: false },
  openGraph: { title: "Página privada", description: "", images: [] },
};

export default function AlumnosLayout({ children }: { children: React.ReactNode }) {
  return children;
}
