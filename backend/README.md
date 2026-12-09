# Backend — Clínica Cárdenas Visión

API REST del portal de empleados: pacientes, citas, agenda de médicos, empleados, gamificación, auditoría y administración de los documentos del chatbot.

- **Node.js 22** y **Express 5**.
- **PostgreSQL** (probado con la versión 17). La base debe trabajar en UTC.
- **Keycloak 26** para el inicio de sesión. La API valida los tokens localmente (firma, expiración, emisor y cliente).
- **Google Calendar** (opcional) para sincronizar las citas con los calendarios de las sedes.

Para producción no se sigue esta guía: la API corre en un contenedor de la carpeta [`despliegue/`](../despliegue/README.md). La descripción completa del sistema está en `DocumentosProyecto/DESCRIPCION_TECNICA_SOFTWARE.md`.

## Estructura

```
backend/
├── server.js                  Arranque: seguridad (helmet, CORS, límites), rutas /api/v1, errores
├── config/
│   ├── schema.sql             Esquema completo para una base vacía
│   ├── seed.sql               Datos iniciales (sedes, especialidades, funciones de gamificación)
│   └── migrations/            Cambios posteriores, AAAA-MM-DD_nombre.sql
├── scripts/
│   ├── migrate.js             Instala el esquema y aplica las migraciones pendientes
│   └── create-admin.js        Crea el primer administrador (Keycloak + base)
└── src/
    ├── infrastructure/        PostgreSQL, Keycloak, Google Calendar
    ├── modules/<módulo>/      Cada módulo: repository → service → controller → routes
    └── shared/                Errores, respuestas, eventos y middlewares (autenticación, roles, límites)
```

Módulos: `auth`, `pacientes`, `citas`, `agenda`, `medicos`, `empleados`, `sedes`, `especialidades`, `gamificacion`, `audit` y `chatbot-docs`. Todas las rutas cuelgan de `/api/v1`. `GET /test-connection` comprueba la conexión con la base.

## Entorno local

Requisitos: Node.js 22 o superior, Docker y un PostgreSQL al que tenga acceso.

### 1. Keycloak

Desde la raíz del repositorio:

```bash
docker compose -f keycloak/docker-compose.yml up -d
```

Importa el realm `Cardenas` con dos clientes: `cardenas-app` (inicio de sesión) y `cardenas-admin` (cuenta de servicio que crea y administra usuarios). La consola queda en `http://localhost:8080/admin`. Defina la contraseña del administrador de Keycloak en `keycloak/.env` (`KC_ADMIN_PASSWORD`).

Genere un secreto nuevo para `cardenas-admin` en la consola (**Clients → cardenas-admin → Credentials → Regenerate**) y cópielo en `KEYCLOAK_ADMIN_CLIENT_SECRET`. El del archivo del realm es solo un marcador.

### 2. Variables de entorno

```bash
cp .env.example .env
```

| Variable | Para qué |
|---|---|
| `DATABASE_URL` | Conexión a PostgreSQL |
| `KEYCLOAK_URL`, `KEYCLOAK_REALM`, `KEYCLOAK_CLIENT_ID` | Keycloak local (`http://127.0.0.1:8080`, `Cardenas`, `cardenas-app`) |
| `KEYCLOAK_ADMIN_CLIENT_ID`, `KEYCLOAK_ADMIN_CLIENT_SECRET` | Cuenta de servicio `cardenas-admin` |
| `CORS_ORIGINS` | Orígenes del frontend. Vacío: los puertos de desarrollo |
| `CHATBOT_URL`, `CHATBOT_INTERNAL_SECRET` | Servicio del chatbot. El secreto debe ser igual al de `chatbot/.env` |
| `GOOGLE_CALENDAR_*` | Sincronización con Google Calendar. Deje vacío `GOOGLE_CALENDAR_CREDENTIALS_PATH` para no crear eventos reales mientras prueba |
| `CALLCENTER_API_KEY` | Clave del agendamiento por call center |

Las credenciales (archivo `.env`, llaves de Google, usuarios de prueba) van en `.env` o en `credentials/`, que git ignora. No las suba al repositorio.

### 3. Base de datos

```bash
npm install
node scripts/migrate.js
```

En una base vacía instala `schema.sql` y `seed.sql`; después aplica las migraciones pendientes y las registra en la tabla `schema_migrations`. Si la base ya tiene tablas pero no tiene control de migraciones, se detiene sin tocar nada.

`node scripts/migrate.js --reset` borra todo el esquema y lo recrea: úselo solo en una base sin datos que quiera conservar.

### 4. Primer administrador

```bash
node scripts/create-admin.js <correo> <contraseña> <nombres> <apellidos> <número_documento>
```

Crea el usuario en Keycloak y lo vincula como empleado con rol `admin`. Su contraseña es definitiva. Los demás empleados los crea el administrador desde el portal, con una contraseña temporal que cada uno cambia en su primer ingreso.

### 5. Iniciar

```bash
npm run dev     # con recarga automática
npm start
```

La API queda en `http://localhost:3000`.

## Pruebas

```bash
npm test
```

Pruebas unitarias con `node --test` (servicios, cliente de Keycloak y base de datos). No necesitan base ni Keycloak. Antes de subir cambios a `Union`, corra `npm test` aquí y compile el frontend (`npx vite build` en `frontend/`).

## Migraciones nuevas

1. Cree `config/migrations/AAAA-MM-DD_descripcion.sql`, sin `BEGIN`/`COMMIT`: el runner abre una transacción por archivo.
2. Refleje el mismo cambio en `config/schema.sql`, para que una base nueva quede igual que una migrada.
3. Corra `node scripts/migrate.js` en local y pruebe.

En producción se aplican con `docker compose exec api node scripts/migrate.js` (ver `despliegue/README.md`). Antes de una migración destructiva en una base compartida, haga una copia y confírmelo con el equipo.
