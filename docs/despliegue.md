# Poner la escuela en internet y mantenerla sana

## 1. Lo que necesita el servidor

- Node.js 22.13 o más nuevo (mejor 24) (usa la base de datos `node:sqlite`, que viene dentro de Node).
- Un disco donde vive `storage/` (base de datos + vídeos e imágenes subidos). **Ese es el tesoro: lo demás se puede reinstalar.**
- Un proxy delante con HTTPS (Caddy o nginx). La web pone sola las cabeceras de seguridad.

## 2. Primera vez

```bash
git clone <repositorio> escuela && cd escuela
npm ci
cp .env.example .env.local      # y rellénalo (ver abajo)
npm run build
npm start -- -p 3000            # mejor con pm2: pm2 start "npm start -- -p 3000" --name escuela
```

Variables de `.env.local`:

| Variable | Para qué |
|---|---|
| `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME` | Crean el administrador la primera vez. En producción la contraseña debe tener 12+ caracteres o la web no arranca. |
| `NEXT_PUBLIC_SITE_URL` | La dirección pública (para enlaces de certificados y cromos). |
| `TRUSTED_PROXIES` | Cuántos proxies hay delante (1 con nginx/Caddy; 2 si además usas Cloudflare). Sirve para frenar ataques a la contraseña por IP. |
| `BACKUP_DIR` | Carpeta en otro disco o sincronizada con la nube para las copias. |

## 3. Copias de seguridad (imprescindible)

```bash
crontab -e
0 3 * * * cd /ruta/escuela && BACKUP_DIR=/ruta/externa npm run backup
```

Cada noche guarda la base de datos (comprobando que la copia está sana), guarda las 30 últimas y copia los archivos nuevos a `BACKUP_DIR`.

**Volver a una copia** (con la web apagada):

```bash
pm2 stop escuela
npm run restore                       # lista las copias
npm run restore -- app-2026-12-03-0300.db --si
pm2 start escuela
```

La base de datos que había se guarda aparte (`storage/app-antes-de-restaurar-…db`), así que restaurar nunca pierde nada.

## 4. Comprobaciones

| Comando | Qué mira |
|---|---|
| `npm run check` | Antes de subir cambios: secretos, permisos de las acciones, tipos, estilo, librerías y prueba rápida. |
| `npm run smoke` | Con la web encendida: páginas privadas cerradas, cabeceras, archivos protegidos. `BASE=https://tu-dominio npm run smoke` para la web real. |
| `npm run test:security` | Solo en local: un alumno de prueba intenta entrar en lo que no debe. |
| `npm run check:data` | Que las monedas, cromos, pandillas y cuentas cuadran. |
| `npm run secrets` | Que no se sube ninguna contraseña ni base de datos a GitHub. |

Vigilancia: da de alta `https://tu-dominio/api/health` en UptimeRobot (gratis, cada 5 min). Responde `{"ok":true}` o dice qué falla (lectura, escritura o disco casi lleno).

## 5. Si algo va mal

| Síntoma | Qué hacer |
|---|---|
| La web no carga | `pm2 logs escuela --lines 100`. Si es la base de datos: `npm run check:data`. |
| `/api/health` dice «disco casi lleno» | Borra copias viejas de `storage/backups` (ya hay copia fuera) o amplía el disco. |
| Alguien dice que le han quitado monedas | En la tienda se ve su historial; los piques quedan registrados con quién y cuándo. |
| Sospechas que alguien ha entrado en tu cuenta | Cambia la contraseña en Ajustes: cierra la sesión en todos los demás dispositivos. El registro de actividad muestra entradas, IPs y cada cambio de admin. |
| Un alumno ya no debe tener acceso | Elimínalo en Miembros: sus sesiones se cierran al momento. |
| Has roto algo al editar un curso | `npm run restore` a la copia de anoche (perderías lo de hoy) o pide ayuda con el registro de actividad, que dice qué se cambió. |

## 6. Lo que ya protege la web

- Contraseñas cifradas (scrypt), límite de intentos por email e IP, y respuesta igual de lenta si el email no existe.
- Sesiones en cookie segura (`__Host-`, solo HTTPS), como mucho 10 dispositivos, caducan a los 30 días.
- Cada acción comprueba quién la pide; las de administración exigen ser admin y quedan registradas.
- Vídeos y archivos de lecciones solo para quien tiene acceso a ese curso.
- El juego no se puede trucar: el servidor decide la hora, los dados y los premios; cada premio se cobra una vez
  (probado con 20 peticiones a la vez) y hay límite de velocidad.
- Lo que escriben los alumnos se limpia (sin scripts ni enlaces peligrosos); las fotos de perfil solo pueden ser subidas a la escuela.
- Cabeceras de seguridad (CSP, sin iframes ajenos, nosniff, HSTS).
