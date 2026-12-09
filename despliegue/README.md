# Despliegue en producción

Pila de producción para el VPS (Oracle Cloud, ARM64, Ubuntu). Corresponde a las
tareas 2.1.3 y 2.1.5 de `DocumentosProyecto/PLAN_DESPLIEGUE_VPS.md`.

| Servicio | Imagen | Qué hace |
|---|---|---|
| `postgres` | `postgres:17-alpine` | Una base para la API (`cardenas_app`) y otra para Keycloak (`keycloak`), cada una con su usuario. Zona horaria UTC |
| `keycloak` | `keycloak:26.0.7` | Inicio de sesión en modo producción (`start`), publicado en `https://<dominio>/auth` |
| `caddy` | `caddy:2-alpine` | HTTPS automático (Let's Encrypt), cabeceras de seguridad y proxy |
| API, frontend, chatbot | — | Se agregan con la tarea 2.1.5 |

## Archivos

| Archivo | Uso |
|---|---|
| `docker-compose.yml` | La pila de producción |
| `docker-compose.local.yml` | Solo para probar en un equipo de desarrollo: publica PostgreSQL en `127.0.0.1:55433` |
| `.env.example` | Variables. Se copia a `.env`, que no se versiona |
| `postgres/initdb/01-bases.sh` | Crea las dos bases y sus usuarios la primera vez que arranca PostgreSQL (volumen vacío) |
| `keycloak/realm-cardenas.json` | Realm `Cardenas` de producción. Los valores `${...}` se reemplazan con las variables del `.env` al importarlo |
| `caddy/Caddyfile` | Sitio, HTTPS y rutas |

## Primera puesta en marcha

1. Copiar `.env.example` a `.env` y completarlo. Cada contraseña y secreto se
   genera con `openssl rand -base64 24` y se guarda en el gestor del equipo.
   `SMTP_PASSWORD` es la contraseña de aplicación de la cuenta de Google del proyecto.
2. Con el subdominio ya apuntando a la IP del VPS y los puertos 80 y 443 abiertos:

   ```sh
   docker compose up -d
   docker compose ps        # postgres y keycloak deben quedar "healthy"
   ```

3. Caddy obtiene el certificado en el primer acceso a `https://<dominio>`.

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
(el navegador lo marca como no confiable; `curl -k` lo acepta).

```sh
docker compose -f docker-compose.yml -f docker-compose.local.yml up -d
# Base de la API: postgresql://cardenas_app:<APP_DB_PASSWORD>@127.0.0.1:55433/cardenas_app
```

Si el puerto 8080 ya lo usa el Keycloak de desarrollo, poner `KC_PUERTO_ADMIN=8081`.

## Comandos útiles

```sh
docker compose logs -f keycloak                                   # registros
docker compose exec caddy caddy reload --config /etc/caddy/Caddyfile   # tras editar el Caddyfile
docker compose down                                               # detener (los datos quedan en los volúmenes)
```

En Git Bash de Windows, anteponer `MSYS_NO_PATHCONV=1` a los comandos con rutas
del contenedor (`/etc/caddy/...`), porque si no las convierte en rutas de Windows.
