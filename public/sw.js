/*
 * La escuela como app: lo único que hace es enseñar una pantalla amable cuando no hay internet.
 * No guarda páginas ni datos (así nadie ve cosas viejas ni de otra cuenta).
 */
const CACHE = "sin-conexion-v2";
const PAGE = "/sin-conexion.html";
const FILES = [PAGE, "/app/logo-192.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (e) => {
  const { request } = e;
  if (request.mode === "navigate" && request.method === "GET") {
    e.respondWith(fetch(request).catch(async () => (await caches.match(PAGE)) ?? Response.error()));
    return;
  }
  // El logo de la pantalla sin conexión (solo si falla internet)
  if (request.method === "GET" && new URL(request.url).pathname === "/app/logo-192.png") {
    e.respondWith(fetch(request).catch(async () => (await caches.match("/app/logo-192.png")) ?? Response.error()));
  }
});
