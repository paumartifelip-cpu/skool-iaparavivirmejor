# IA para Vivir Mejor — plataforma de comunidad

Plataforma propia de la comunidad (cursos, comunidad, calendario, miembros…), editable desde la propia web.

## Arrancar en local

```bash
npm install
npm run dev        # http://localhost:3000
```

Necesita una base de datos Postgres (en producción, Supabase). Pon su dirección en `.env.local`;
la primera vez se crean solas las tablas, los cursos iniciales y un administrador tomado de `.env.local`:

```
DATABASE_URL=postgres://...
ADMIN_EMAIL=...
ADMIN_PASSWORD=...
ADMIN_NAME=Pau
```

## Cómo está ordenado el código

```
src/
  app/                 Las páginas (una carpeta por dirección: /classroom, /community, /juego…)
    (main)/            Todo lo que necesita sesión iniciada
      */(inicio)/      La página principal de cada pestaña con su pantalla de carga (los paréntesis no salen en la dirección)
    api/, media/       Subidas, comprobación de salud y archivos protegidos
  components/          Piezas de pantalla, por temas:
    layout/            Cabecera, pestañas, menú, buscador, celebraciones (lo que rodea a cada página)
    ui/                Piezas sueltas: ventanas, botones de subir y compartir, iconos, editor de texto
    courses/           Cursos y lecciones (cinema/: la vista «Cine»)
    community/, members/, calendar/, map/, about/   Cada sección con lo suyo
    rewards/           Logros, misiones, cromos (coins/: monedas y tienda; club/: personajes y mercado)
    game/, vm/         El juego (vm/ = «La vuelta al mundo»)
  lib/                 La lógica del servidor, por temas:
    core/              Base de datos y su esquema, errores, utilidades, efectos
    auth/              Sesiones, contraseñas, quién puede ver qué, límites de uso, registro de seguridad
    courses/           Cursos, lecciones, tests, clase de los lunes
    community/         Publicaciones, comentarios, «me gusta», avisos, historias
    game/              «La vuelta al mundo»: mapa, ataques, Primeros pasos, desbloqueos
    rewards/           Monedas, logros, misiones, temporada, tienda, personajes y cromos
scripts/               Copias de seguridad, pasar datos a Supabase y comprobaciones (npm run …)
docs/                  Guías: despliegue, estructura de los cursos (fuente de verdad) y reglas del juego
public/seed/           Portadas e imágenes iniciales
```

Los archivos `*-actions.ts` son las acciones que se llaman desde el navegador: cada una comprueba
quién la pide (lo vigila `npm run check:actions`).

## Qué hay hecho

- **Inicio** (`/inicio`): la primera pestaña y lo primero que se ve al entrar; a cada alumno le sale lo suyo.
  - Arriba, lo que le toca: seguir su lección, repetir un test suspendido, la última que le falta, el curso siguiente o la primera
    lección. Solo se le adelanta una clase en directo a punto de empezar o un país suyo que se pierde en menos de 3 horas.
  - «Para ti, hoy»: hasta 3 señales, una por tema, las más importantes para él (premio, país, racha y huevo, clase, avisos…).
    En Master no sale nada del juego.
  - «Tus cursos»: otro a medias, el que sigue, el de su lista, un curso nuevo de algo que le interesa.
  - Qué sale y en qué orden se decide en `src/lib/home/home-rules.ts` (sin base de datos); los datos los junta `home-data.ts`.
  - En el móvil, «Miembros» está en el menú de la foto (en la barra de abajo no caben más).
- **Cursos** (`/classroom`): tarjetas con portada, descripción y progreso; 30 por página.
  - Admin: «Nuevo curso», menú ⋯ en cada tarjeta (editar, mover, eliminar), portada subida desde la web,
    borrador/publicado y acceso (abierto, por nivel, privado).
- **Tres vistas de cursos** (botón arriba a la derecha, cada uno elige la suya y se recuerda): «Ilustrada» con portadas
  y «Clásica», una lista sobria sin imágenes con títulos formales (el «Título formal» de cada curso o, si está vacío,
  el nombre sin números, emojis ni mayúsculas).
  Y «Cine», estilo plataforma de series: portada grande con el curso que estás viendo (o el siguiente por empezar),
  filas deslizables «Seguir viendo», «Lo más visto este mes», «Episodios nuevos» (lecciones de los últimos 14 días),
  una fila por cada «Fila en la vista Cine» que pongas al editar un curso (vacío: «El camino» para los numerados y
  «Todas las series» para el resto) y «Vuelve a verlas» con los completados. Al pulsar una serie se abre su ficha
  (temporadas = módulos, episodios = lecciones, «Similares» de la misma fila) y cada episodio se ve a pantalla completa
  en `/ver/<lección>`: controles propios, ±10 s, velocidad, lista de episodios, recuerda por dónde ibas, marca la
  lección como vista al 90 % y pasa solo al siguiente episodio a los 10 s.
  En ordenador, la portada grande reproduce en silencio un avance del episodio que toca (botón de sonido y de
  volver a verlo), «Seguir viendo» enseña el episodio concreto con su miniatura, cada uno puede guardar series en
  «Mi lista» y la cabecera pasa a oscuro.
  La ficha de cada serie dice cuántos episodios faltan para el certificado y, al terminarla, enlaza a él.
- **Certificados** (`/certificado/<id>`, públicos): al terminar un curso; botones para añadirlo al perfil de LinkedIn,
  compartirlo y descargarlo en PDF, un texto listo para la publicación y, para quien lo visita sin cuenta, una
  invitación a unirse a la comunidad.
  Ojo: los vídeos de YouTube «solo para miembros» o «privados» no se reproducen dentro; ponlos en «Oculto» (no listado).
- **Tests en las lecciones**: el admin añade preguntas de 2–4 respuestas con explicación; el alumno responde con
  corrección al momento y gana XP (+3 al aprobar con el 70 %, +6 con pleno, una sola vez).
- **Dentro del curso** (`/classroom/[id]`): módulos y lecciones a la izquierda, lección a la derecha,
  botón «Completar» y anterior/siguiente.
  - Admin: añadir/renombrar/reordenar/eliminar módulos y lecciones; editar lección con vídeo
    (subida de archivo con progreso o enlace de YouTube, Vimeo, Loom, Wistia, Drive), texto enriquecido
    con imágenes, y borrador/publicada.
- **Ajustes** (`/settings`, solo admin): nombre, logo y descripción de la comunidad.
- Inicio de sesión con email y contraseña.

- **Comunidad** (`/community`): muro con categorías, orden (actividad, nuevas, más gustadas), «me gusta»,
  comentarios con respuestas y publicaciones fijadas. Admin: editar categorías y fijar/borrar cualquier publicación.
- **Calendario** (`/calendar`): mes y próximos eventos en la hora de cada miembro, eventos semanales,
  «Añadir a Google Calendar» y descarga .ics. Admin: crear y editar eventos.
- **Miembros** (`/members`): buscador, en línea, niveles y perfil de cada uno. Admin: añadir miembro
  (genera una contraseña temporal), hacer admin y eliminar.
- **Mi perfil** (`/perfil`): foto, nombre, «sobre mí», ubicación en el mapa y cambio de contraseña.
- **Mapa** (`/map`): miembros sobre OpenStreetMap con su foto (ubicación aproximada, la que cada uno elige).
- **Gamificación**: XP (2 por lección, 10 por cromo, 1 por «me gusta» recibido y extra por logros) que sube los
  9 niveles; racha de días seguidos (🔥 arriba); 28 logros de bronce, plata, oro y diamante (catálogo en
  `src/lib/rewards/achievements.ts`, basta con añadir uno ahí) con celebración al conseguirlos y al subir de nivel;
  página **Mis logros** (`/logros`) y logros en el perfil de cada miembro.
- **Misiones diarias y reto semanal** (`src/lib/rewards/quests.ts`): cada día 3 misiones (una fija y dos que rotan); al
  completarlas se abre un **cofre sorpresa** (5–40 XP al azar). Cada semana, un reto (+30 XP) que cambia el lunes.
  Se ven en Classroom, en la barra lateral de Comunidad y en Mis logros. Al completar una lección sale «+2 XP».
- **Efectos «satisfactorios»** (`src/lib/core/fx.ts`): partículas, sonidos cortos sintetizados y vibración en el móvil al
  dar «me gusta», completar lecciones, acertar en los tests, abrir cofres, subir de nivel y terminar un curso (fuegos
  artificiales). Cada uno puede quitar los sonidos en su menú de perfil. Respetan «reducir movimiento».
- **Huevos de pascua** (logros secretos, salen como «???» en Mis logros): lección dorada (1 de cada 20, fija por
  persona, +5 XP), Rey Midas (5 doradas), día de suerte (1 entre 150), madrugador (5–7 h), un año en la comunidad,
  código Konami, pulsar 7 veces el logo, buscar «42» y estar en la web a las 11:11. Para añadir uno: `ACHIEVEMENTS`
  con `secret: true` (y `egg: true` si lo descubre el navegador con `foundEgg`).
- **Notificaciones** (campana) y **búsqueda** (barra de arriba) de publicaciones, cursos, lecciones y miembros.
- **Acerca de** (`/about`) y página pública **/unete** para quien no tiene cuenta. Admin: vídeo o imagen, texto y precio.

Pendiente: registro abierto y pagos.

## Seguridad

- Contraseñas con scrypt; sesiones en cookie `httpOnly` + `SameSite=Lax` (+ `Secure` en producción) y guardadas
  en la base de datos solo como hash SHA-256.
- Inicio de sesión limitado: 5 fallos por email o 30 por IP cada 15 minutos; misma respuesta (y mismo tiempo)
  exista o no el email. Cambiar la contraseña cierra la sesión en los demás dispositivos.
- Todo el HTML que escriben los usuarios se limpia (solo etiquetas seguras; iframes solo de YouTube, Vimeo, Loom,
  Wistia y Drive).
- Subidas: los miembros solo pueden subir su foto (imagen real, máx. 10 MB); el admin, imágenes, vídeos y archivos.
  Se comprueban la extensión, los bytes reales y que una imagen sea de verdad una imagen.
- Cabeceras: Content-Security-Policy, X-Frame-Options, nosniff, Referrer-Policy, Permissions-Policy y HSTS (producción).
- Los errores esperados (validaciones, permisos) llegan con su mensaje también en producción (`src/lib/core/errors.ts`).
- Acceso a lecciones centralizado (`src/lib/auth/access.ts`): completar lecciones, responder tests y «Mi lista» solo
  funcionan con contenido que el miembro puede ver (publicado, no privado y de su nivel). Así nadie consigue el
  certificado de un curso cerrado.
- Límites de uso por persona (`src/lib/auth/rate-limit.ts`): publicaciones, comentarios, «me gusta», tests, subidas,
  cambios de perfil y de contraseña. Los admins no tienen límite. Van en memoria: con un solo servidor basta.
- Login: la IP se toma de la última entrada de `X-Forwarded-For` (la que pone nuestro proxy; con varios proxies,
  `TRUSTED_PROXIES=n`). Si llueven fallos de muchas IPs a la vez, el login se ralentiza para todos. Contraseñas débiles
  (las más usadas, solo números cortos, que contengan el email) se rechazan al cambiarla.
- En producción la cookie de sesión es `__Host-session` (solo HTTPS y solo este dominio exacto).
- **Registro de seguridad** (`src/lib/auth/audit.ts`, visible en Ajustes): inicios de sesión, bloqueos, cambios de
  contraseña y acciones de admin (borrar cursos, módulos o lecciones, miembros, roles…), con fecha e IP, 180 días.
- `npm run check`: tipos + lint + vulnerabilidades de dependencias + `npm run smoke` (15 comprobaciones contra la web
  arrancada: accesos sin sesión, cookies falsas, archivos privados, `../`, subidas, cabeceras, secretos). Pásalo antes
  de cada publicación; en el servidor, `BASE=https://tu-dominio npm run smoke`.
- Páginas amables de error y de «no encontrado» (con botón de reintentar), en vez de pantallas en blanco.

## Rendimiento con muchos miembros

- Cada página pide a la vez lo que no depende de otra cosa, y lo que se repite en una misma página se pide una vez
  (`src/lib/core/db.ts`). Para medir: `DB_PROFILE=1 npm run dev` escribe cada consulta y lo que tarda.
- Al pulsar una pestaña sale al momento su pantalla de carga; volver a una vista hace menos de 30 s es instantáneo.

- Postgres (Supabase) con conexión reutilizada desde Cloudflare (Hyperdrive). Índices en todas las búsquedas
  frecuentes (progreso, sesiones, publicaciones, avisos…).
- Las operaciones que cambian monedas, cromos o el juego van una detrás de otra (nunca se pisan) y se cancelan
  solas si tardan más de 15 s. Los límites de uso se guardan en la base de datos, así que valen con muchos servidores.

## Copias de seguridad y monitorización

- `npm run backup` → copia de la base de datos en `storage/backups/` (comprueba que se puede leer y guarda las 30 últimas);
  `npm run restore` vuelve a una. Con Supabase Pro hay además copias diarias automáticas. Guía: `docs/despliegue.md`.
- `GET /api/health` → `{ "ok": true }` si la web y la base de datos responden (para avisos de caída).

## Dónde se guardan las cosas

- Base de datos: Postgres (Supabase), la de `DATABASE_URL`. La antigua `storage/app.db` (SQLite) solo sirve para pasar los datos (`npm run db:migrate`).
- Archivos subidos: en Cloudflare R2 (en tu ordenador, `storage/uploads/`) — se sirven en `/media/...` solo a usuarios con sesión.
- Portadas iniciales: `public/seed/covers/`.
