import type { Metadata, Viewport } from "next";
import { Atkinson_Hyperlegible_Next, Gabarito } from "next/font/google";
import { OFFICIAL_URL } from "@/lib/core/site-url";
import { cursos, GRATIS_URL } from "@/lib/gratis/cursos";
import "./gratis.css";

// Atkinson Hyperlegible está hecha para leerse bien aunque se vea poco
const text = Atkinson_Hyperlegible_Next({ subsets: ["latin"], variable: "--g-text", display: "swap" });
const title = Gabarito({ subsets: ["latin"], weight: ["700", "800"], variable: "--g-title", display: "swap" });

export const viewport: Viewport = { themeColor: "#ffc928", width: "device-width", initialScale: 1, viewportFit: "cover" };

export async function generateMetadata(): Promise<Metadata> {
  const open = !!(await cursos());
  const name = "Cursos gratis de Pau Martí";
  const description = "Cursos para empezar de cero. Entra, elige una clase y dale al play. Gratis y sin registrarte.";
  return {
    metadataBase: new URL(GRATIS_URL),
    title: { default: name, template: `%s · ${name}` },
    description,
    // Hasta que abra, que no salga en Google
    robots: { index: open, follow: open },
    openGraph: { title: name, description, siteName: name, locale: "es_ES", type: "website", images: [] },
  };
}

export default async function GratisLayout({ children }: { children: React.ReactNode }) {
  const list = await cursos();
  return (
    <div className={`gr ${text.variable} ${title.variable}`}>
      {list ? (
        children
      ) : (
        <main className="gr-soon">
          <h1>Muy pronto</h1>
          <p>Aquí vas a encontrar cursos gratis para empezar de cero. Vuelve en unos días.</p>
        </main>
      )}
      <footer className="gr-foot">
        <p>Cursos gratis de Pau Martí</p>
        <nav aria-label="Más enlaces">
          <a href={OFFICIAL_URL}>La escuela completa</a>
          <a href={`${OFFICIAL_URL}/legal/privacidad`}>Privacidad</a>
          <a href={`${OFFICIAL_URL}/legal/aviso`}>Aviso legal</a>
        </nav>
      </footer>
    </div>
  );
}
