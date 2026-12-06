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

## Paso 1 · Crear la base de datos en Supabase

1. Entra en supabase.com → **New project**.
   - Nombre: `escuela`. Región: **Central EU (Frankfurt)**.
   - Contraseña de la base de datos: genera una larga y **guárdala en tu gestor de contraseñas**.
2. Cuando esté lista, pulsa **Connect** (arriba) → pestaña **Connection string** → **Session pooler**.
   Copia la dirección (empieza por `postgresql://postgres.xxxx:[YOUR-PASSWORD]@aws-…pooler.supabase.com:5432/postgres`)
   y cambia `[YOUR-PASSWORD]` por tu contraseña. Esa es tu **DATABASE_URL**.
   - Usa siempre la del puerto **5432**. La del 6543 («Transaction pooler») no sirve para esta web.
3. Ponla en tu `.env.local` (este archivo nunca se sube a GitHub):
   ```
   DATABASE_URL=postgresql://postgres.xxxx:TU-CONTRASEÑA@aws-…pooler.supabase.com:5432/postgres
   ```

## Paso 2 · Pasar los datos (alumnos, progreso, juego…)

Desde la carpeta del proyecto, en la terminal:

```bash
npm run db:migrate -- --dry-run   # prueba: lo comprueba todo y no guarda nada
npm run db:migrate                # ahora sí: copia todo
```

- Lee la base antigua (`storage/app.db`) y lo copia todo en una sola operación: si algo falla, no queda nada a medias.
- Al final compara cuántas filas hay en cada tabla. Tiene que decir **✅ Datos copiados**.
- Si la base de Supabase ya tiene alumnos, se niega a escribir encima (para no pisar nada).
- La copia también deja la base cerrada a internet: Supabase trae una «API» pública que esta web no usa; las tablas quedan bloqueadas para ella.

> Si los alumnos siguen usando la web antigua mientras tanto, haz este paso justo antes de cambiar el dominio, para no perder lo último.

## Paso 3 · Cuenta de Cloudflare

1. Crea la cuenta en cloudflare.com.
2. **Workers & Pages → Plans** → activa **Workers Paid** (5 $/mes).
3. **R2** → actívalo (pide una tarjeta, pero hasta 10 GB es gratis).
4. En la terminal, conecta tu ordenador con tu cuenta (se abre el navegador para que entres tú):
   ```bash
   npx wrangler login
   ```

## Paso 4 · Preparar Cloudflare (solo la primera vez)

```bash
# El almacén para fotos y archivos
npx wrangler r2 bucket create escuela-uploads

# La conexión rápida con Supabase (pon tu DATABASE_URL entre las comillas)
npx wrangler hyperdrive create escuela-db --connection-string="postgresql://postgres.xxxx:TU-CONTRASEÑA@aws-…pooler.supabase.com:5432/postgres"
```

El último comando responde con un **id** (letras y números). Ábrelo en `wrangler.jsonc` y cámbialo aquí:

```jsonc
"id": "PON_AQUI_EL_ID_DE_HYPERDRIVE",   →   "id": "el-id-que-te-ha-dado",
```

El administrador (solo se usa si la base no tiene ninguno; con los datos ya pasados no hace falta, pero no molesta):

```bash
npx wrangler secret put ADMIN_EMAIL      # te pregunta el valor
npx wrangler secret put ADMIN_PASSWORD   # 12 caracteres o más
```

En `.env.local` pon también la dirección pública (se usa al construir la web):

```
NEXT_PUBLIC_SITE_URL=https://tu-dominio.com
```

## Paso 5 · Subir la web

```bash
npm run cf:deploy
```

Tarda 1–2 minutos. Al acabar te da una dirección tipo `https://escuela.tu-usuario.workers.dev`. Ábrela y entra con tu cuenta.

Cada vez que cambies algo de la web, vuelve a ejecutar `npm run cf:deploy`. Si una subida sale mal,
en Cloudflare → Workers → escuela → **Deployments** puedes volver a la anterior con un clic.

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
| Alguien dice que le han quitado monedas | En la tienda se ve su historial; los piques quedan registrados con quién y cuándo. |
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
