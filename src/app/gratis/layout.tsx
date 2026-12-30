import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { OFFICIAL_URL } from "@/lib/core/site-url";
import { cursos, GRATIS_URL } from "@/lib/gratis/cursos";
import "./gratis.css";

export const viewport: Viewport = { themeColor: "#f2f2f6", width: "device-width", initialScale: 1, viewportFit: "cover" };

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
    <div className="gr">
      <Link href="/" className="gr-brand">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/icon.png" alt="" width={36} height={36} />
        Cursos gratis de Pau
      </Link>
      {list ? (
        children
      ) : (
        <main className="gr-soon">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/iconos/b-aprender@4x.webp" alt="" width={200} height={200} />
          <h1>Muy pronto</h1>
          <p>Aquí vas a encontrar cursos gratis para empezar de cero. Vuelve en unos días.</p>
        </main>
      )}
      <footer className="gr-foot">
        <nav aria-label="Más enlaces">
          <a href={OFFICIAL_URL}>La escuela completa</a>
          <a href={`${OFFICIAL_URL}/legal/privacidad`}>Privacidad</a>
          <a href={`${OFFICIAL_URL}/legal/aviso`}>Aviso legal</a>
        </nav>
      </footer>
    </div>
  );
}
