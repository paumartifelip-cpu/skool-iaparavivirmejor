import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV !== "production";

// Política de seguridad del contenido: qué puede cargar la página y desde dónde.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' https://www.youtube.com${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "media-src 'self' blob:",
  "font-src 'self' data:",
  // 'self': la ventana de «La escuela por dentro» (al llegar desde otra página de la web manda la política de esa página)
  "frame-src 'self' https://www.youtube-nocookie.com https://www.youtube.com https://player.vimeo.com https://www.loom.com https://fast.wistia.net https://drive.google.com https://www.instagram.com https://platform.twitter.com https://www.tiktok.com https://www.facebook.com",
  `connect-src 'self' https://nominatim.openstreetmap.org${isDev ? " ws: wss:" : ""}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self), payment=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  ...(isDev ? [] : [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" }]),
];

const nextConfig: NextConfig = {
  serverExternalPackages: ["sanitize-html"],
  // En Cloudflare las imágenes se sirven tal cual (ya se suben optimizadas); así no hace falta pagar Cloudflare Images.
  images: { unoptimized: process.env.CLOUDFLARE === "1" },
  poweredByHeader: false,
  // Reenviar la consola del navegador escribe en .next/dev/logs y, con varias pestañas abiertas,
  // provocaba recargas en bucle en desarrollo.
  logging: { browserToTerminal: false },
  // El servidor MCP de desarrollo guarda en .next/dev/logs lo que pasa en el navegador; cada escritura
  // recompilaba y recargaba las pestañas abiertas, que volvían a escribir: un bucle de recargas.
  experimental: {
    mcpServer: false,
    // Lo máximo que puede enviar una acción (texto de una publicación, test…). Los archivos grandes van por /api/upload.
    serverActions: { bodySizeLimit: "1mb" },
    // Volver a una pestaña vista hace menos de 1 minuto es instantáneo. Lo que cambia una acción (completar,
    // comprar, publicar…) se actualiza igual al momento, porque las acciones borran esta memoria.
    // Lo que se precarga (al pasar el ratón o solo) vale 2 minutos, no 5: así no ves datos viejos.
    staleTimes: { dynamic: 60, static: 120 },
  },
  // arboldenavidad.paumartifelip.com: su portada es el árbol de regalos (src/app/ruleta).
  // gratis.paumartifelip.com: otra web, con cursos gratis (src/app/gratis). Allí ninguna dirección llega a la escuela.
  // alumnos.paumartifelip.com: quién paga y cuánto (src/app/alumnos), solo para Pau. Allí solo existen esa página y la contraseña.
  // eventos.paumartifelip.com: la próxima clase en directo (src/app/eventos), para apuntarla en el calendario y para entrar.
  async rewrites() {
    const eventos = [{ type: "host" as const, value: "eventos.paumartifelip.com" }];
    const gratis = [{ type: "host" as const, value: "gratis.paumartifelip.com" }];
    const alumnos = [{ type: "host" as const, value: "alumnos.paumartifelip.com" }];
    return {
      beforeFiles: [
        { source: "/", has: eventos, destination: "/eventos" },
        { source: "/:path((?!_next/|api/|eventos$|eventos/)[^.]+)", has: eventos, destination: "/eventos/:path" },
        { source: "/", has: alumnos, destination: "/alumnos" },
        { source: "/:path((?!_next/|api/|alumnos$|alumnos/|login$)[^.]+)", has: alumnos, destination: "/alumnos/:path" },
        { source: "/", has: [{ type: "host", value: "arboldenavidad.paumartifelip.com" }], destination: "/ruleta" },
        { source: "/", has: gratis, destination: "/gratis" },
        { source: "/:path((?!_next/|api/|gratis$|gratis/)[^.]+)", has: gratis, destination: "/gratis/:path" },
      ],
      afterFiles: [],
      fallback: [],
    };
  },
  // Direcciones antiguas: se mandan a su sitio nuevo sin cargar ninguna página.
  async redirects() {
    return [
      { source: "/members/ruleta", destination: "/members/regalos", permanent: false },
      { source: "/tienda", destination: "/juego/tienda", permanent: false },
      { source: "/leaderboards", destination: "/juego/objetivos", permanent: false },
      { source: "/juego/division", destination: "/juego/objetivos", permanent: false },
      { source: "/juego/carta", destination: "/juego/pasaporte", permanent: false },
      // «Acerca de la escuela» se quitó (Pau, 17-12-2026): lo que decía ya está en la portada pública (/unete)
      { source: "/about", destination: "/inicio", permanent: false },
      // La dirección antigua (workers.dev) manda a la nueva, con la misma página. Los avisos de Stripe
      // se siguen aceptando en la antigua por si alguno llega tarde.
      // Quien escribe la dirección con «http://» va a la versión segura (sin ella no se puede entrar:
      // la sesión solo viaja por https).
      {
        source: "/:path*",
        has: [
          { type: "host", value: "escuela.paumartifelip.com" },
          { type: "header", key: "x-forwarded-proto", value: "http" },
        ],
        destination: "https://escuela.paumartifelip.com/:path*",
        permanent: true,
      },
      {
        source: "/:path*",
        has: [
          { type: "host", value: "arboldenavidad.paumartifelip.com" },
          { type: "header", key: "x-forwarded-proto", value: "http" },
        ],
        destination: "https://arboldenavidad.paumartifelip.com/:path*",
        permanent: true,
      },
      {
        source: "/:path*",
        has: [
          { type: "host", value: "gratis.paumartifelip.com" },
          { type: "header", key: "x-forwarded-proto", value: "http" },
        ],
        destination: "https://gratis.paumartifelip.com/:path*",
        permanent: true,
      },
      {
        source: "/:path*",
        has: [
          { type: "host", value: "alumnos.paumartifelip.com" },
          { type: "header", key: "x-forwarded-proto", value: "http" },
        ],
        destination: "https://alumnos.paumartifelip.com/:path*",
        permanent: true,
      },
      {
        source: "/:path*",
        has: [
          { type: "host", value: "eventos.paumartifelip.com" },
          { type: "header", key: "x-forwarded-proto", value: "http" },
        ],
        destination: "https://eventos.paumartifelip.com/:path*",
        permanent: true,
      },
      // Lo que escribe la gente lo lee Pau en la escuela, donde ya tiene la sesión abierta
      { source: "/problemas", has: [{ type: "host", value: "eventos.paumartifelip.com" }], destination: "https://escuela.paumartifelip.com/problemas", permanent: false },
      { source: "/eventos/:path*", has: [{ type: "host", value: "escuela.paumartifelip.com" }], destination: "https://eventos.paumartifelip.com/:path*", permanent: false },
      // Al poner la contraseña, la escuela manda a «Inicio»: en este subdominio es la lista de alumnos
      { source: "/inicio", has: [{ type: "host", value: "alumnos.paumartifelip.com" }], destination: "/", permanent: false },
      { source: "/alumnos", has: [{ type: "host", value: "escuela.paumartifelip.com" }], destination: "https://alumnos.paumartifelip.com", permanent: false },
      // La web gratuita solo se abre en su dirección
      { source: "/gratis/:path*", has: [{ type: "host", value: "escuela.paumartifelip.com" }], destination: "https://gratis.paumartifelip.com/:path*", permanent: false },
      // En el subdominio del árbol solo vive el árbol: cualquier otra página se abre en la escuela.
      // (Los archivos, con un punto en el nombre, y lo interno de Next se sirven igual en los dos sitios.)
      {
        source: "/:path((?!_next/|api/|ruleta$)[^.]+)",
        has: [{ type: "host", value: "arboldenavidad.paumartifelip.com" }],
        destination: "https://escuela.paumartifelip.com/:path",
        permanent: false,
      },
      {
        source: "/:path((?!api/stripe/webhook).*)",
        has: [{ type: "host", value: "escuela.paumartifelip.workers.dev" }],
        destination: "https://escuela.paumartifelip.com/:path",
        permanent: true,
      },
    ];
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // La muestra de la escuela (/mirar/…): solo nuestra web puede meterla en una ventana (/por-dentro)
      { source: "/mirar/:path*", headers: [{ key: "Content-Security-Policy", value: csp.replace("frame-ancestors 'none'", "frame-ancestors 'self'") }, { key: "X-Frame-Options", value: "SAMEORIGIN" }, { key: "X-Robots-Tag", value: "noindex" }] },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
