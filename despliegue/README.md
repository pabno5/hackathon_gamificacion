# Despliegue en producción

Pila de producción para el VPS (Oracle Cloud, ARM64, Ubuntu). Corresponde a las
tareas 2.1.3, 2.1.5, 2.1.6, 2.1.8 y 2.1.9 de `DocumentosProyecto/PLAN_DESPLIEGUE_VPS.md`.

**Para montar el servidor desde cero** (crear la instancia en Oracle, endurecerla,
subdominio, copia externa y monitoreo), seguir [SERVIDOR.md](SERVIDOR.md).

Todo se publica en un solo dominio:

| Ruta | Servicio |
|---|---|
| `/` y las rutas de la aplicación | Frontend (archivos compilados, servidos por Caddy) |
| `/api/...` | API |
| `/chatbot/buscar` | Consulta pública del chatbot (la administración de documentos solo la usa la API por la red interna) |
| `/auth/...` | Keycloak (sin la consola de administración ni el realm `master`) |

| Servicio | Imagen | Qué hace |
|---|---|---|
| `postgres` | `postgres:17-alpine` | Una base para la API (`cardenas_app`) y otra para Keycloak (`keycloak`), cada una con su usuario. Zona horaria UTC |
| `keycloak` | `keycloak:26.0.7` | Inicio de sesión en modo producción (`start`), publicado en `https://<dominio>/auth` |
| `api` | `cardenas-api` (se construye: `api/Dockerfile`) | API Node en modo producción |
| `chatbot` | `cardenas-chatbot` (se construye: `chatbot/Dockerfile`) | Chatbot con el modelo de embeddings incluido. Los PDF y su índice quedan en el volumen `chatbot_data` |
| `respaldo` | `cardenas-respaldo` (se construye: `respaldo/Dockerfile`) | Copia diaria de las dos bases y de los PDF del chatbot, y copia externa cifrada |
| `caddy` | `cardenas-web` (se construye: `caddy/Dockerfile`) | Caddy con el frontend compilado: HTTPS automático (Let's Encrypt), cabeceras de seguridad y proxy |

Las imágenes se construyen desde la raíz del repositorio (`.dockerignore` deja
fuera los `.env`, las credenciales y las dependencias locales).

## Archivos

| Archivo | Uso |
|---|---|
| `docker-compose.yml` | La pila de producción |
| `docker-compose.local.yml` | Solo para probar en un equipo de desarrollo: publica PostgreSQL en `127.0.0.1:55433` |
| `.env.example` | Variables. Se copia a `.env`, que no se versiona |
| `postgres/initdb/01-bases.sh` | Crea las dos bases y sus usuarios la primera vez que arranca PostgreSQL (volumen vacío) |
| `keycloak/realm-cardenas.json` | Realm `Cardenas` de producción. Los valores `${...}` se reemplazan con las variables del `.env` al importarlo |
| `caddy/Caddyfile` | Sitio, HTTPS y rutas |
| `api/`, `chatbot/`, `caddy/Dockerfile` | Construcción de las imágenes |
| `respaldo/` | Scripts de copia, restauración y programación |
| `servidor/` | Preparación del VPS (`preparar-servidor.sh`), generación del `.env` (`generar-env.sh`), secretos sin mostrarlos en pantalla (`poner-secreto.sh`) y DuckDNS (`actualizar-duckdns.sh`). Ver [SERVIDOR.md](SERVIDOR.md) |
| `respaldos/` | **No se versiona.** Copias locales (tienen datos personales) |
| `credentials/` | **No se versiona.** Aquí va la llave de Google Calendar (`google-calendar-credentials.json`) |

## Primera puesta en marcha

1. Crear el `.env` con `bash servidor/generar-env.sh <dominio>` (genera las
   contraseñas y secretos) y completar lo que el script lista. Si se hace a mano,
   cada secreto se genera con `openssl rand -hex 24` (no base64: un `/` rompe
   `DATABASE_URL`). Guardar el `.env` en el gestor del equipo.
   `SMTP_PASSWORD` es la contraseña de aplicación de la cuenta de Google del proyecto.
2. Con el subdominio ya apuntando a la IP del VPS y los puertos 80 y 443 abiertos:

   ```sh
   docker compose up -d --build   # la primera construcción tarda (el chatbot, varios minutos)
   docker compose ps              # postgres, keycloak, api y chatbot deben quedar "healthy"
   ```

3. Crear el esquema y el primer administrador (una sola vez):

   ```sh
   docker compose run --rm --no-deps api node scripts/migrate.js
   docker compose run --rm --no-deps api node scripts/create-admin.js <correo> '<contraseña>' <nombres> <apellidos> <documento>
   ```

   Escribir el segundo comando con un espacio al inicio para que no quede en el
   historial de la terminal. `migrate.js` también aplica las migraciones nuevas
   en cada actualización.

4. Caddy obtiene el certificado en el primer acceso a `https://<dominio>`.

## Actualizar

```sh
git pull
docker compose up -d --build
docker compose run --rm --no-deps api node scripts/migrate.js
```

## Copias de seguridad

El servicio `respaldo` hace una copia diaria a las 3:00 a. m. (hora de Colombia;
`RESPALDO_HORA_UTC=8`) y otra al arrancar si no hay una de las últimas 24 horas.
Cada copia queda en `respaldos/<fecha>/` con:

| Archivo | Contenido |
|---|---|
| `cardenas_app.dump`, `keycloak.dump` | Las dos bases (`pg_dump`) |
| `globales.sql` | Roles de PostgreSQL |
| `chatbot.tar.gz` | PDF del chatbot y su índice |
| `SHA256SUMS` | Sumas para verificar que la copia no está dañada |

Se conservan las últimas 7 copias locales (`RESPALDO_RETENER`). El contenedor
aparece como no sano si la última copia tiene más de 26 horas.

**Copia externa (necesaria: si se pierde el VPS se pierde todo).** Las copias
tienen datos personales, así que salen del VPS solo cifradas con
[age](https://age-encryption.org):

1. En un equipo del equipo (no en el VPS): `age-keygen -o cardenas-respaldo.key`.
   Guardar ese archivo en el gestor del equipo: sin él no se pueden leer las copias.
2. Poner la llave pública (`age1...`, la imprime el comando) en
   `RESPALDO_CLAVE_PUBLICA`.
3. Configurar el destino con rclone en `credentials/rclone.conf` (por ejemplo,
   el almacenamiento de objetos de Oracle, compatible con S3) y ponerlo en
   `RCLONE_DESTINO` (p. ej. `oracle:cardenas-respaldos`).
4. `docker compose up -d respaldo` y revisar `docker compose logs respaldo`.

Se borran las copias externas de más de 30 días (`RESPALDO_DIAS_EXTERNOS`).

**Aviso si una copia falla.** Con `RESPALDO_AVISO_URL` (un chequeo de
Healthchecks.io), cada copia correcta avisa y cada falla avisa con `/fail`; si un
día no llega el aviso, el servicio manda un correo (ver SERVIDOR.md, paso 10).

Copia manual: `docker compose run --rm respaldo respaldo.sh`.

### Restaurar

```sh
docker compose stop api keycloak chatbot
docker compose run --rm respaldo restaurar.sh            # lista las copias
docker compose run --rm respaldo restaurar.sh <fecha> --si
docker compose up -d
```

Verifica las sumas antes de tocar nada y reemplaza las dos bases y los PDF del
chatbot. Para una copia externa, descifrarla antes en `respaldos/`:

```sh
age -d -i cardenas-respaldo.key cardenas_<fecha>.tar.age | tar -xf - -C respaldos/
```

En un servidor nuevo: primero `docker compose up -d postgres` con el mismo `.env`
(crea las bases vacías), luego restaurar y después levantar el resto.

## Google Calendar

Copiar la llave de la cuenta de servicio a `credentials/google-calendar-credentials.json`,
poner `GOOGLE_CALENDAR_AUTO_SYNC=true` en el `.env` y `docker compose up -d api`.
Sin la llave, la API funciona y la sincronización queda apagada.

## Consola de administración de Keycloak

La consola y el realm `master` **no se publican** en internet: Caddy responde 404
en `/auth/admin` y `/auth/realms/master`. Se entra por un túnel SSH:

```sh
ssh -L 8080:127.0.0.1:8080 <usuario>@<ip-del-vps>
# y en el navegador del equipo: http://localhost:8080/auth/admin
```

Usuario `KC_ADMIN_USUARIO` y contraseña `KC_ADMIN_PASSWORD`. Esa cuenta es
temporal: al primer ingreso, crear un administrador con nombre propio en el realm
`master` y borrar la temporal.

## Seguridad del realm

| Medida | Valor |
|---|---|
| Contraseñas | Mínimo 8 caracteres, distintas del correo |
| Intentos fallidos | Tras 5 intentos seguidos, bloqueo temporal desde 1 minuto, hasta 15 como máximo. La cuenta se desbloquea sola |
| Registro público | Desactivado: los usuarios los crea el administrador desde la aplicación |
| HTTPS | Obligatorio para direcciones externas (`sslRequired: external`) |
| Secreto de `cardenas-admin` | Nuevo, solo en el `.env` del VPS (no es el de desarrollo) |

El realm se importa **solo si no existe**. Después, los cambios se hacen en la
consola; editar `realm-cardenas.json` no cambia un realm ya creado.

## Cómo se conecta la API

La API llama a Keycloak por la red interna, pero los tokens llevan la dirección
pública. Por eso necesita las dos:

```env
KEYCLOAK_URL=http://keycloak:8080/auth
KEYCLOAK_ISSUER=https://<dominio>/auth/realms/Cardenas
KEYCLOAK_ADMIN_CLIENT_SECRET=<el mismo valor de KC_ADMIN_CLIENT_SECRET>
```

## Probar en un equipo de desarrollo

Con `DOMINIO=localhost` Caddy usa un certificado de su propia CA local
(el navegador lo marca como no confiable; `curl -k` lo acepta). Para que Node
lo acepte: `docker compose cp caddy:/data/caddy/pki/authorities/local/root.crt .`
y `NODE_EXTRA_CA_CERTS=root.crt`. Con una llave de Groq falsa el chatbot
arranca y busca en los PDF, pero no responde.

```sh
docker compose -f docker-compose.yml -f docker-compose.local.yml up -d
# Base de la API: postgresql://cardenas_app:<APP_DB_PASSWORD>@127.0.0.1:55433/cardenas_app
```

Si el puerto 8080 ya lo usa el Keycloak de desarrollo, poner `KC_PUERTO_ADMIN=8081`.

## Comprobar la imagen del chatbot en ARM64

Oracle usa ARM64. Desde un equipo x86 se puede compilar en emulación (tarda
30 minutos o más) y probar que arranca:

```sh
docker buildx build --platform linux/arm64 -f chatbot/Dockerfile -t cardenas-chatbot:arm64 --load ..
docker run --rm --platform linux/arm64 -e GROQ_API_KEY=prueba cardenas-chatbot:arm64
# debe mostrar "Índice listo" y "Uvicorn running"; Ctrl+C para salir
```

## Comandos útiles

```sh
docker compose logs -f keycloak                                   # registros
docker compose exec caddy caddy reload --config /etc/caddy/Caddyfile   # tras editar el Caddyfile
docker compose down                                               # detener (los datos quedan en los volúmenes)
```

En Git Bash de Windows, anteponer `MSYS_NO_PATHCONV=1` a los comandos con rutas
del contenedor (`/etc/caddy/...`), porque si no las convierte en rutas de Windows.
