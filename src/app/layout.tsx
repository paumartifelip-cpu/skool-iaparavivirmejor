import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import AppWorker from "@/components/layout/AppWorker";
import NewVersionWatch from "@/components/layout/NewVersionWatch";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });

export const metadata: Metadata = {
  title: "IA para Vivir Mejor",
  description: "La comunidad de IA para Vivir Mejor",
  // Para que las imágenes al compartir un enlace apunten a la dirección buena (se fija al construir la web)
  metadataBase: process.env.NEXT_PUBLIC_SITE_URL ? new URL(process.env.NEXT_PUBLIC_SITE_URL) : undefined,
  appleWebApp: {
    capable: true,
    title: "IA Vivir Mejor",
    statusBarStyle: "default",
  },
};

export const viewport: Viewport = {
  themeColor: "#ffffff",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es" className={inter.variable} suppressHydrationWarning>
      <body className="min-h-screen font-sans antialiased" suppressHydrationWarning>
        {/* Android ofrece instalar la app a veces antes de que cargue la página: se guarda para el botón «Instalar» */}
        <script dangerouslySetInnerHTML={{ __html: `addEventListener("beforeinstallprompt",function(e){e.preventDefault();window.__instalar=e;dispatchEvent(new Event("instalable"))})` }} />
        <NewVersionWatch />
        <AppWorker />
        {children}
      </body>
    </html>
  );
}
