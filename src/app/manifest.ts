import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "IA para Vivir Mejor",
    short_name: "IA Vivir Mejor",
    description: "La escuela y comunidad de IA para Vivir Mejor",
    start_url: "/classroom",
    display: "standalone",
    background_color: "#f5f5f7",
    theme_color: "#ffffff",
    lang: "es",
    icons: [
      { src: "/icon.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/apple-icon.png", sizes: "180x180", type: "image/png" },
    ],
  };
}
