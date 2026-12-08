# Poner la escuela en internet y mantenerla sana

La web vive en **Cloudflare** (la página) y en **Supabase** (la base de datos con alumnos, progreso, monedas…).
Las fotos y archivos que se suben van a **Cloudflare R2** (un almacén de archivos).

```
Alumno → tu dominio → Cloudflare Workers (la web) ─┬─ Hyperdrive → Supabase (base de datos)
                                                    └─ R2 (fotos y archivos subidos)
```

Lo que pagas al mes (aprox.):

| Qué | Precio | ¿Hace falta? |
|---|---|---|
| Dominio (Cloudflare Registrar) | ~10 € al año | Sí |
| Cloudflare Workers «Paid» | 5 $ | Sí: el plan gratis solo deja 10 ms de cálculo por visita y entrar con contraseña ya gasta ~100 ms |
| Cloudflare R2 | 0 € hasta 10 GB | Sí (gratis con poco uso) |
| Supabase Free | 0 € | Para empezar. Ojo: no guarda copias y se pausa si pasa una semana sin visitas |
| Supabase Pro | 25 $ | Cuando haya alumnos de verdad: copias diarias automáticas y sin pausas |

---

## Paso 1 · La base de datos en Supabase ✅ (hecho)

Proyecto «ia-para-vivir-mejor.» en Irlanda (eu-west-1), con los datos ya copiados. La dirección de la base de datos
(**DATABASE_URL**, la del «Session pooler», puerto **5432**) está en tu `.env.local`, que nunca se sube a GitHub.
La vas a necesitar una vez más, en el paso 4: búscala en Supabase → **Connect** → **Session pooler**.

## Paso 2 · Pasar los datos ✅ (hecho)

Ya están en Supabase. Si algún día hay que repetirlo: `npm run db:migrate -- --dry-run` y luego `npm run db:migrate`.

## Paso 3 · Cuenta de Cloudflare

1. Crea la cuenta en cloudflare.com.
2. **Workers & Pages → Plans** → activa **Workers Paid** (5 $/mes).
3. **R2** (menú de la izquierda) → actívalo (pide una tarjeta, pero hasta 10 GB es gratis).

## Paso 4 · Preparar Cloudflare (solo la primera vez, todo desde el panel)

**El almacén de fotos y archivos:**
R2 → **Create bucket** → nombre exacto `escuela-uploads` → ubicación **Western Europe** → Create.

**La conexión rápida con Supabase (Hyperdrive):**
Menú **Storage & Databases → Hyperdrive → Create configuration**:
- Nombre: `escuela-db`
- **Connection string**: pega tu DATABASE_URL (la del Session pooler, puerto 5432, con tu contraseña puesta).
- Create. Arriba sale su **ID** (letras y números). **Pásaselo a Claude**: lo pone en `wrangler.jsonc` y lo sube
  a GitHub. (El ID no es secreto: sin tu contraseña no sirve para nada.)

> Hasta que el ID esté en `wrangler.jsonc`, la primera subida del paso 5 falla. Por eso este paso va antes.

## Paso 5 · Conectar GitHub y subir la web

Ojo: **no elijas «Pages»**. Esta web necesita **Workers** (Pages no sirve para la versión de Next.js que usamos).
En el panel los dos están en el mismo sitio, «Workers & Pages».

1. **Workers & Pages → Create → Workers → Import a repository**.
2. Conecta tu cuenta de GitHub (te pide permiso en GitHub: dale acceso solo a este repositorio) y elige el repositorio
   de la escuela.
3. Rellena así:

   | Campo | Qué poner |
   |---|---|
   | Project name | `escuela` (tiene que coincidir con `name` en `wrangler.jsonc`) |
   | Production branch | `main` |
   | Build command | `npm run cf:build` |
   | Deploy command | `npx opennextjs-cloudflare deploy` |
   | Non-production branch deploy command | `npx opennextjs-cloudflare upload` |
   | Root directory | (vacío) |

4. En **Advanced settings → Build variables** añade:

   | Nombre | Valor |
   |---|---|
   | `NEXT_PUBLIC_SITE_URL` | `https://tu-dominio.com` (de momento, la dirección `…workers.dev` que te dé) |

5. **Deploy**. Tarda 3–5 minutos. Al acabar te da una dirección tipo `https://escuela.tu-usuario.workers.dev`.
   Ábrela y entra con tu cuenta.

Desde ahora **cada vez que se sube algo a GitHub (rama main), Cloudflare lo publica solo**. Si una versión sale mal:
Workers & Pages → escuela → **Deployments** → vuelve a la anterior con un clic.

**Variables de la web** (Workers & Pages → escuela → **Settings → Variables and Secrets**), opcionales:

| Nombre | Tipo | Para qué |
|---|---|---|
| `CONTACT_URL` | Text | Enlace de «¿Has olvidado tu contraseña?» (tu WhatsApp, Instagram… tiene que empezar por https://) |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Secret | Solo si la base estuviera vacía (crea el primer administrador). Con los datos ya pasados no hace falta. |

No hace falta poner `DATABASE_URL` en Cloudflare: la web usa Hyperdrive.

## Paso 6 · El dominio

1. Cloudflare → **Domain Registration → Register domain** → compra el que quieras (~10 €/año el `.com`).
2. Workers & Pages → **escuela → Settings → Domains & Routes → Add → Custom domain** → escribe tu dominio.
   Cloudflare pone solo el certificado HTTPS.
3. Comprueba que todo está bien:
   ```bash
   BASE=https://tu-dominio.com npm run smoke
   ```

## Paso 7 · Cerrar bien Supabase (5 minutos)

En el panel de Supabase:

- **Project Settings → Data API** → desactiva la **Data API** (esta web no la usa; así nadie puede intentar entrar por ahí).
- **Project Settings → Database → SSL Configuration** → activa **Enforce SSL**.
- Cuando pases a **Pro**: **Database → Backups** ya hace copias diarias. Si quieres poder volver a cualquier minuto, añade **PITR**.

## Paso 8 · Pasar las fotos y archivos ya subidos (si hay)

Si en `storage/uploads` hay archivos (ahora mismo está vacío), súbelos a R2 manteniendo la misma ruta.
Por ejemplo, para `storage/uploads/public/abc.png`:

```bash
npx wrangler r2 object put escuela-uploads/public/abc.png --file storage/uploads/public/abc.png --remote
```

> Vídeos de lecciones: mejor en YouTube (oculto), Vimeo o Loom y pegar el enlace. En Cloudflare cada subida
> desde la web puede ser como mucho de ~90 MB.

---

## Copias de seguridad

Con Supabase Pro ya hay copias diarias. Además (y en el plan gratis, imprescindible) puedes hacer las tuyas:

```bash
npm run backup                          # guarda storage/backups/escuela-FECHA.json.gz (las 30 últimas)
BACKUP_DIR=/ruta/en/la/nube npm run backup   # además deja una copia en otra carpeta (iCloud, Drive…)
```

Usa la `DATABASE_URL` de `.env.local`. Se puede hacer con la web funcionando.

**Volver a una copia:**

```bash
npm run restore                                         # lista las copias
npm run restore -- escuela-2026-12-03-030000.json.gz    # comprueba esa copia
npm run restore -- escuela-2026-12-03-030000.json.gz --si   # la restaura
```

Antes de restaurar hace una copia de cómo está la base en ese momento, y todo va en una sola operación:
si algo falla, la base se queda como estaba.

Las fotos y archivos subidos están en R2, que Cloudflare guarda en varios sitios a la vez.

## Comprobaciones

| Comando | Qué mira |
|---|---|
| `npm run check` | Antes de subir cambios: secretos, permisos de las acciones, tipos, estilo, librerías y prueba rápida. |
| `npm run smoke` | Con la web encendida: páginas privadas cerradas, cabeceras, archivos protegidos. `BASE=https://tu-dominio npm run smoke` para la web real. |
| `npm run test:security` | Solo en local: un alumno de prueba intenta entrar en lo que no debe. |
| `npm run test:entrada` | Solo en local: un alumno de prueba entra, completa una lección, sale y vuelve a entrar; comprueba que no se le borra nada. |
| `npm run check:data` | Que las monedas, personajes, equipos y cuentas cuadran (usa la `DATABASE_URL`). |
| `npm run secrets` | Que no se sube ninguna contraseña ni base de datos a GitHub. |

Vigilancia: da de alta `https://tu-dominio/api/health` en UptimeRobot (gratis, cada 5 min). Responde `{"ok":true}` o dice qué falla.

## Probar la versión de Cloudflare en tu ordenador

Necesitas un Postgres local en el puerto 5544 (el de `localConnectionString` en `wrangler.jsonc`):

```bash
npm run cf:preview     # construye y abre la web en http://localhost:8787
```

## Si algo va mal

| Síntoma | Qué hacer |
|---|---|
| La web no carga | Cloudflare → Workers → escuela → **Logs** (salen los errores). Si acabas de subir algo: **Deployments** → vuelve a la anterior. |
| `/api/health` dice que falla la base de datos | Mira en Supabase si el proyecto está en pausa (plan gratis) o si hay un aviso. |
| Alguien dice que le han quitado monedas | `npm run check:data` comprueba que todo cuadra; cada movimiento está en la tabla `coin_ledger` (Supabase → Table Editor). |
| Sospechas que alguien ha entrado en tu cuenta | Cambia la contraseña en Ajustes: cierra la sesión en todos los demás dispositivos. El registro de actividad muestra entradas, IPs y cada cambio de admin. |
| Un alumno ya no debe tener acceso | Elimínalo en Miembros: sus sesiones se cierran al momento. |
| Has roto algo al editar un curso | `npm run restore` a la copia de anoche (perderías lo de hoy) o mira el registro de actividad, que dice qué se cambió. |

## Lo que ya protege la web

- Contraseñas cifradas con scrypt reforzado (las antiguas se refuerzan solas cuando la persona entra).
- Límite de intentos: 5 por email y 30 por IP cada 15 minutos. Cuenta aunque lleguen muchos intentos a la vez,
  y la IP es la real (en Cloudflare no se puede falsificar). Respuesta igual de lenta si el email no existe.
- Límites de uso (publicar, comentar, jugar, subir…) guardados en la base de datos: valen aunque Cloudflare
  reparta las visitas entre muchos servidores.
- Sesiones en cookie segura (`__Host-`, solo HTTPS), como mucho 10 dispositivos, caducan a los 30 días.
- Cada acción comprueba quién la pide; las de administración exigen ser admin y quedan registradas.
- Vídeos y archivos de lecciones solo para quien tiene acceso a ese curso.
- El juego no se puede trucar: el servidor decide la hora, los dados y los premios; cada premio se cobra una vez
  (probado con 8 compras a la vez: solo sale una).
- Ninguna operación se queda colgada: si algo tarda más de 15 segundos se cancela y el alumno ve «vuelve a intentarlo».
- La base de datos no se puede leer desde internet: solo la web, con su contraseña.
- Lo que escriben los alumnos se limpia (sin scripts ni enlaces peligrosos); las fotos se comprueban por dentro.
- Cabeceras de seguridad (CSP, sin iframes ajenos, nosniff, HSTS).
