import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import AppWorker from "@/components/layout/AppWorker";
import { ENV_URL, OFFICIAL_URL } from "@/lib/core/site-url";
import NewVersionWatch from "@/components/layout/NewVersionWatch";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });

export const metadata: Metadata = {
  title: "IA para Vivir Mejor",
  description: "La comunidad de IA para Vivir Mejor",
  // Para que las imágenes al compartir un enlace apunten a la dirección buena (se fija al construir la web)
  metadataBase: new URL(ENV_URL || OFFICIAL_URL),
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
        {/* Android ofrece instalar la app a veces antes de que cargue la página: se guarda para el botón «Instalar».
            Y el traductor de Chrome: mete cada texto en <font>, y React se rompía al quitar o cambiar un texto (en
            «Apúntate» no salía el aviso del email y pulsar «Pagar» no hacía nada). Si el nodo ya no está donde React
            cree, no se toca en vez de fallar (el arreglo conocido de React, issue 11538). */}
        <script dangerouslySetInnerHTML={{ __html: `addEventListener("beforeinstallprompt",function(e){e.preventDefault();window.__instalar=e;dispatchEvent(new Event("instalable"))});(function(P){if(!P)return;var r=P.removeChild,i=P.insertBefore;P.removeChild=function(c){return c&&c.parentNode!==this?c:r.apply(this,arguments)};P.insertBefore=function(n,f){return f&&f.parentNode!==this?n:i.apply(this,arguments)}})(typeof Node=="function"&&Node.prototype)` }} />
        <NewVersionWatch />
        <AppWorker />
        {children}
      </body>
    </html>
  );
}
