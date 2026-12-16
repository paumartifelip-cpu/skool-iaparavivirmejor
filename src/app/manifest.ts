import type { MetadataRoute } from "next";

/** La escuela como app instalable (PWA): nombre, icono y accesos rápidos al mantener pulsado el icono. */
export default function manifest(): MetadataRoute.Manifest {
  const icon = (n: number, name = "logo") => ({ src: `/app/${name}-${n}.png`, sizes: `${n}x${n}`, type: "image/png" });
  const shortcut = (name: string, url: string) => ({ name, url, icons: [icon(192)] });
  return {
    id: "/inicio",
    name: "IA para Vivir Mejor",
    short_name: "IA Vivir Mejor",
    description: "La escuela y comunidad de IA para Vivir Mejor",
    lang: "es",
    dir: "ltr",
    start_url: "/inicio",
    scope: "/",
    display: "standalone",
    background_color: "#060f2b",
    theme_color: "#ffffff",
    categories: ["education"],
    icons: [
      { ...icon(192), purpose: "any" },
      { ...icon(512), purpose: "any" },
      // Android lo recorta en círculo o en gota: esta versión lleva más margen para que no se corte el birrete
      { ...icon(192, "logo-borde"), purpose: "maskable" },
      { ...icon(512, "logo-borde"), purpose: "maskable" },
    ],
    shortcuts: [shortcut("Mis cursos", "/classroom"), shortcut("Comunidad", "/community"), shortcut("Calendario", "/calendar"), shortcut("Jugar", "/juego")],
  };
}
