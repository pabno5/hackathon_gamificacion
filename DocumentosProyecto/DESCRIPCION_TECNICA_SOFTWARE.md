# Descripción Técnica del Software — Plataforma Cárdenas Visión

**Grupo:** Boyacoding UX · **Cliente:** Cárdenas Visión
**Versión:** 2 (borrador) · **Fecha:** 9 de diciembre de 2026
**Estado del código descrito:** rama `Union`, commit `050aa366` (9 de diciembre de 2026). Parte de la integración de la rama `quitar-historia-clinica` (16 commits) sobre `Union`, hecha el 8 de diciembre de 2026. Incluye las correcciones del recorrido de pruebas del 8 de diciembre (registro de pacientes, panel de progreso, fechas y horas, mensaje de cuenta desactivada). También incluye los cambios del 9 de diciembre: contraseña inicial temporal, desactivación en Keycloak, mensajes del portal, aviso legal del chatbot y preparación del servidor.

**Propósito:** describir cómo está construido el software, qué hace cada parte, cómo se configura y se opera, y qué falta para desplegarlo en el servidor propio de la clínica con Keycloak y PostgreSQL. Complementa el Documento Técnico (arquitectura y despliegue) y el Manual de Usuario.

---

## 1. Resumen

| Aspecto | Descripción |
|---|---|
| Tipo | Aplicación web de tres partes: sitio público con chatbot, portal del personal y API |
| Usuarios | Personal de la clínica (recepción, médico, administrador) y visitantes del sitio público |
| Lenguajes | JavaScript (backend y frontend), TypeScript (frontend), Python (chatbot), SQL (base de datos) |
| Base de datos | PostgreSQL |
| Autenticación | **Keycloak** (OpenID Connect). Reemplaza a Supabase Auth |
| Historia clínica | **Eliminada.** La clínica la gestiona en su propio sistema |
| Despliegue previsto | VPS en Oracle Cloud administrado por el equipo, en la región Colombia Central (Bogotá): máquina Ampere (ARM) con Ubuntu 24.04. Plataforma, Keycloak, base de datos y chatbot en contenedores detrás de Caddy (HTTPS), en un solo dominio. Ver la sección 11.4, `despliegue/README.md` y `despliegue/SERVIDOR.md` |

---

## 2. Cambios de esta versión

### 2.1 Qué se incorporó frente a `Union`

| Cambio | Detalle |
|---|---|
| Autenticación con Keycloak | El backend inicia sesión, renueva y cierra sesiones con Keycloak, verifica los tokens con sus llaves públicas y crea los usuarios del personal con su API de administración. Se eliminó la dependencia de Supabase Auth en el backend |
| Historia clínica eliminada | Se borraron el módulo de la API, la exportación a PDF, la pantalla del portal y la tabla (con una migración). Se desactivaron las 6 funciones de gamificación que dependían de ella |
| El médico agenda citas | El médico puede crear, cambiar y cancelar citas, y registrar pacientes al agendar |
| Agendamiento con horarios reales | Nueva pantalla de agendamiento: fecha → horario → especialista → confirmar, basada en la disponibilidad real de la agenda |
| Documento de identidad | El número de documento es único sin importar el tipo: en Colombia la TI y la CC de una persona comparten número. La rama había permitido repetirlo con otro tipo; se revirtió en el esquema |
| Supabase retirado del frontend | El panel de progreso se actualiza consultando la API cada 30 segundos, con la página visible. Ya no depende de Supabase Realtime, que no recibía cambios con Keycloak |
| Correcciones del recorrido de pruebas | El registro de pacientes nuevos desde Citas ya no falla con los campos opcionales en blanco. Las fechas y horas (última actividad, auditoría) ya no salen corridas 5 horas. La barra de progreso ya no muestra más de 100%. Un empleado desactivado ve un mensaje propio al intentar ingresar |
| Keycloak para desarrollo | `keycloak/docker-compose.yml` y `keycloak/realm-cardenas.json` levantan un Keycloak local con el realm y los clientes |
| Ajustes visuales | Correcciones de diseño en todas las pantallas del portal; el botón **Agendar** de la página pública baja a la sección del chat |
| Documentos | Se agregaron a la carpeta `Documentos/` los checklists de pruebas y documentos de requerimientos (ver sección 12.1) |

### 2.2 Commits que no llegaron a la versión final

Cuatro commits del 7 de diciembre se hicieron sobre la versión antigua del código (anterior a la reestructuración en `backend/src/`). Al integrar `Union` en la rama, sus cambios quedaron en archivos que ya no existen, así que **no están en la versión final**:

| Commit | Qué pretendía | Situación en la rama |
|---|---|---|
| `a69d7f43` | Proveedor genérico de pacientes por documento (`services/pacientesProvider.js`) | El archivo no existe. La migración de documento único, el README y una prueba lo mencionan |
| `7e689c62` | Buscar paciente por tipo y número de documento en el frontend | No se rehace: el número es único sin importar el tipo, y la búsqueda por número es la correcta |
| `ebb6e9bf` | Mensajes emergentes en inicio y cierre de sesión, y al guardar pacientes y citas | **Rehecho el 9 de diciembre:** el portal muestra "Sesión iniciada" y "Sesión cerrada", y los avisos de la agenda salen como notificaciones |
| `7a76297b` | README con pacientes por documento y conexión con APIs externas | **Reemplazado el 9 de diciembre:** `backend/README.md` se reescribió para PostgreSQL y Keycloak |

Solo queda pendiente el proveedor genérico de pacientes (`a69d7f43`), que depende de la integración con el sistema de la clínica.

---

## 3. Componentes

### 3.1 Estructura del repositorio

| Carpeta | Contenido |
|---|---|
| `backend/` | API REST (Node.js + Express): módulos, servicios, integraciones, scripts, esquema y migraciones |
| `frontend/` | Sitio público y portal del personal (React + TypeScript + Vite) |
| `chatbot/` | Servicio del asistente virtual (Python + FastAPI) |
| `keycloak/` | Configuración de Keycloak para desarrollo |
| `despliegue/` | Producción: `docker-compose.yml` con PostgreSQL, Keycloak, la API, el chatbot, Caddy con el frontend y el servicio de copias de seguridad (`respaldo/`). Incluye los Dockerfile, el realm de producción, el script que crea las dos bases, los scripts del servidor (`servidor/`) y las guías `README.md` (la pila) y `SERVIDOR.md` (el VPS paso a paso) |
| `Documentos/` | Checklists de pruebas y documentos de requerimientos (versionados en el repositorio) |
| `DocumentosProyecto/` | Documentación del proyecto |

### 3.2 Backend

**Tecnologías (según `backend/package.json`):**

| Paquete | Versión | Uso |
|---|---|---|
| express | ^5.1.0 | Servidor HTTP y rutas |
| pg | ^8.11.3 | Conexión a PostgreSQL (pool único) |
| jose | ^5.10.0 | Verificación de los tokens de Keycloak (JWKS) |
| zod | ^4.4.3 | Validación de datos de entrada |
| googleapis | ^164.1.0 | Google Calendar |
| nodemailer | ^10.6.6 | Avisos por correo al paciente (SMTP) |
| node-cron | ^4.2.1 | Sincronización programada con Google Calendar |
| multer | ^2.0.2 | Recepción de archivos PDF para el chatbot |
| helmet | ^8.2.0 | Cabeceras de seguridad |
| express-rate-limit | ^8.5.2 | Límite de peticiones por IP |
| cookie-parser, cors, body-parser, dotenv | — | Utilidades |

Se retiraron `@supabase/supabase-js` y `pdfkit`.

**Estructura (`backend/src/`):**

| Carpeta | Responsabilidad |
|---|---|
| `modules/` | Un módulo por dominio: `auth`, `pacientes`, `especialidades`, `sedes`, `medicos`, `empleados`, `citas`, `agenda`, `gamificacion`, `audit`, `chatbot-docs` |
| `infrastructure/` | Pool de base de datos, cliente de Keycloak, Google Calendar, listeners de eventos y cron de sincronización |
| `shared/` | Errores, middlewares (autenticación, roles, validación, API key, límites), respuestas, paginación, bus de eventos y utilidades de fecha y orígenes |

Patrón de cada módulo: **repositorio** (consultas SQL) → **servicio** (reglas de negocio) → **controlador** (HTTP) → **router** (rutas y middlewares). Las dependencias se conectan a mano en la función de cada módulo.

**Bus de eventos.** Los servicios emiten eventos internos (`cita.created`, `cita.updated`, `cita.cancelada`, `empleado.created`, `empleado.desactivado`, `tour.completado`, `tour.reiniciado`). Los listeners hacen la sincronización con Google Calendar y los avisos por correo al paciente. Todo ocurre en el mismo proceso.

### 3.3 Cliente de Keycloak (`infrastructure/keycloak.js`)

| Función | Qué hace |
|---|---|
| `login` | Pide los tokens a Keycloak con el correo y la contraseña (flujo *password grant*) |
| `refrescar` | Renueva el token de acceso con el token de renovación |
| `logout` | Cierra la sesión en Keycloak e invalida el token de renovación |
| `verificarToken` | Verifica firma, expiración y emisor con las llaves públicas de Keycloak, y que el token sea del cliente del portal |
| `crearUsuario`, `eliminarUsuario` | Altas y bajas de usuarios con la cuenta de servicio de administración. Los empleados se crean con contraseña temporal |
| `habilitarUsuario` | Habilita o deshabilita el usuario; al deshabilitarlo cierra sus sesiones |
| `buscarIdPorCorreo`, `fijarContrasena` | Usados en el cambio de la contraseña inicial |
| `enviarCorreoReset` | Pide a Keycloak que envíe el correo de "actualizar contraseña". El enlace dura una hora y requiere SMTP configurado en el realm |

**Clientes del realm `Cardenas`:**

| Cliente | Tipo | Uso |
|---|---|---|
| `cardenas-app` | Público, con *password grant* habilitado | Inicio de sesión del portal (a través del backend) |
| `cardenas-admin` | Confidencial, con cuenta de servicio (roles `manage-users` y `view-users`) | Gestión de usuarios desde el backend |

### 3.4 Frontend

**Tecnologías (según `frontend/package.json`):**

| Paquete | Versión | Uso |
|---|---|---|
| react, react-dom | ^18.3.1 | Interfaz |
| react-router-dom | ^7.9.5 | Rutas, incluidas las protegidas por rol |
| vite, tailwindcss | ^6.4.6, ^4.1.3 | Compilación, servidor de desarrollo y estilos |
| axios | ^1.13.1 | Cliente de la API, con interceptores de token y de errores |
| react-big-calendar, moment | ^1.19.4 | Calendario de citas |
| driver.js | ^1.4.0 | Guía de bienvenida (tour) |
| sonner | ^2.0.3 | Mensajes emergentes |
| recharts, react-hook-form, radix-ui | varias | Gráficos, formularios y componentes de interfaz |

**Sesión.** `service/user.service.js` inicia sesión contra `POST /api/v1/auth/login`, guarda el token de acceso y el de renovación en `localStorage`, renueva el token 30 segundos antes de que venza y avisa los cambios de sesión al contexto de autenticación.

**Rutas principales:**

| Ruta | Acceso | Pantalla |
|---|---|---|
| `/` | Público | Página de la clínica, con chatbot |
| `/login` | Público | Ingreso al portal y solicitud de recuperación de contraseña |
| `/portal/inicio` | Cualquier rol autenticado | Panel de inicio |
| `/portal/dashboard` | Administrador | Progreso de gamificación y documentos del chatbot |
| `/portal/agenda` | Cualquier rol autenticado | Calendario de citas |
| `/portal/citas` | Recepcionista, médico, administrador | Identificación del paciente y agendamiento con horarios reales |
| `/portal/pacientes` | Recepcionista, administrador | Búsqueda y datos de los pacientes |
| `/portal/admin` | Administrador | Empleados, especialidades, sedes, médicos, turnos, reportes y auditoría |

Se eliminaron `/portal/historias` y `/reset-password`. La nueva contraseña se define en la página de Keycloak, que al terminar vuelve a `/login`.

Las rutas protegidas comprueban el rol en el cliente solo para mostrar la pantalla. **La autorización real está en la API**, que vuelve a validar el rol en cada petición.

### 3.5 Chatbot (servicio externo)

Sin cambios en esta versión.

| Elemento | Descripción |
|---|---|
| Archivo principal | `chatbot/busqueda_pdf.py` (FastAPI) |
| Documentos | PDF en `chatbot/documentos/`. Al subir uno, se extrae el texto, se divide en fragmentos y se resume cada fragmento con el modelo de lenguaje |
| Búsqueda | Embeddings con `all-MiniLM-L6-v2` (sentence-transformers) e índice FAISS en memoria |
| Respuesta | Modelo `llama-3.3-70b-versatile` en Groq. Alternativa local con Ollama (`LLM_PROVIDER=ollama`) |
| Almacenamiento | SQLite (`documentos.db`): caché de fragmentos y resúmenes |
| Endpoints públicos | `POST /buscar` (consulta), `GET /` (estado) |
| Endpoints de administración | `GET`, `POST` y `DELETE /admin/documentos`, con el encabezado `X-Internal-Secret`; solo los llama la API |

---

## 4. Base de datos

### 4.1 Tablas

**Personal y catálogos**

| Tabla | Contenido |
|---|---|
| `personas` | Datos de empleados y pacientes. El número de documento es **único sin importar el tipo** |
| `roles` | `admin`, `medico`, `recepcionista` |
| `empleados` | Vínculo de una persona con su usuario de Keycloak (`auth_uid` guarda el `sub` del token), su rol, su estado y si debe completar el tour |
| `medicos` | Médico vinculado a un empleado, con número de licencia y horario de almuerzo |
| `especialidades`, `medico_especialidad` | Especialidades y su relación con los médicos |
| `sedes`, `medico_sede` | Sedes (con su calendario de Google) y los médicos que atienden en cada una |

**Agenda**

| Tabla | Contenido |
|---|---|
| `citas` | Paciente, médico, sede, especialidad, fecha, hora de inicio y fin, motivo, estado, canal, motivo de cancelación e identificador del evento en Google Calendar |
| `configuracion_agenda` | Una sola fila: hora de inicio y fin de la jornada, duración del turno |
| `bloqueos_agenda` | Espacios en que un médico no atiende |

**Gamificación**

| Tabla | Contenido |
|---|---|
| `gamificacion_features` | 16 funciones activas: 7 de recepción, 2 de médico y 7 de administrador. Las 6 que dependían de la historia clínica (R-08, M-03 a M-07) están desactivadas |
| `gamificacion_progreso` | Qué funciones usó cada empleado y cuándo |
| `gamificacion_sesiones_tour` | Cada recorrido de bienvenida: quién lo activó, si se completó y cuándo |

**Auditoría**

| Tabla | Contenido |
|---|---|
| `audit_log` | Cambios en `personas`, `citas` y `empleados`: tabla, acción, datos anteriores y nuevos, empleado que lo hizo. La acción admite también `SELECT`, para auditar consultas de pacientes |

**Tablas eliminadas o sin uso**

| Tabla | Situación |
|---|---|
| `historias_clinicas` | Eliminada por la migración `2026-12-07_quitar_historias_clinicas.sql` |
| `documentos` | Retirada del esquema: ningún código la usaba |

### 4.2 Tipos, vistas y disparadores

- **Tipo `estado_cita`:** pendiente, confirmada, en_atencion, completada, cancelada, no_asistio.
- **Tipo `canal_cita`:** presencial, telefonico.
- **Vistas:** `v_gamificacion_resumen` (avance por empleado) y `v_disponibilidad_medicos`.
- **Disparadores:** actualización automática de `updated_at`; registro en `audit_log`; creación automática del progreso de gamificación al crear un empleado.
- **Restricciones:** la hora de fin de una cita es posterior a la de inicio; una cita cancelada debe tener motivo; cada evento de Google Calendar corresponde a una sola cita.
- **Borrado lógico:** personas y citas usan `deleted_at`. Las consultas lo filtran.

### 4.3 Creación, migraciones y datos de partida

| Archivo | Función |
|---|---|
| `backend/config/schema.sql` | Esquema completo para PostgreSQL estándar: tablas, tipos, índices, disparadores y vistas. Ya incluye la agenda, el registro del actor en la auditoría y las migraciones de diciembre |
| `backend/config/seed.sql` | Roles, sede, especialidades y las 16 funciones de gamificación activas |
| `backend/config/migrations/2026-12-07_documento_unico_por_tipo.sql` | Auditoría de consultas; también hacía el documento único por tipo y número, regla que revierte la migración del 8 de diciembre |
| `backend/config/migrations/2026-12-09_documento_unico_por_numero.sql` | El número de documento vuelve a ser único sin importar el tipo. Falla sin cambiar nada si encuentra un número repetido |
| `backend/config/migrations/2026-12-07_gamificacion_sin_historias.sql` | Desactiva las funciones de historia clínica y borra su progreso |
| `backend/config/migrations/2026-12-07_quitar_historias_clinicas.sql` | Elimina la tabla de historias clínicas. Exige un respaldo previo, que según el archivo se guarda fuera de git |
| `backend/scripts/migrate.js` | En una base vacía crea el esquema y los datos de partida; después aplica las migraciones pendientes de `config/migrations/` y las registra en la tabla `schema_migrations`. No toca una base creada antes de ese control (`--reset` borra todo; usar con cuidado) |
| `backend/scripts/create-admin.js` | Crea el primer administrador en Keycloak y su registro de empleado |

Una instalación nueva parte del esquema actualizado y ya registra como aplicadas las migraciones de diciembre. En la base de desarrollo, creada antes de este control, las migraciones se aplican a mano y con respaldo. Las migraciones nuevas se agregan a `config/migrations/` con prefijo de fecha y sin `BEGIN`/`COMMIT` (el script ejecuta cada una en su propia transacción).

---

## 5. API REST

Todas las rutas (salvo las indicadas) se montan bajo `/api/v1`. Todas las respuestas tienen la forma `{ "success": true, "data": ... }` o `{ "success": false, "error": { "code", "message" } }`. Las listas paginadas incluyen `meta` (total, página, límite y si hay más páginas). El límite por página es de 100.

| Módulo | Método y ruta | Acceso | Función |
|---|---|---|---|
| Sistema | `GET /` | Público | Confirmación de que el servidor responde |
| Sistema | `GET /test-connection`, `GET /api/v1/salud` | Público | Estado de la base de datos (sin detalles técnicos). La segunda la publica Caddy para el monitoreo externo |
| Sistema | `GET /api/v1/calendar/sync-stats` | Administrador | Estadísticas del sincronizador de Google Calendar |
| auth | `POST /auth/login` | Público (límite estricto) | Inicio de sesión con Keycloak; devuelve los tokens y el perfil |
| auth | `POST /auth/cambiar-password-inicial` | Público (límite estricto) | Primer ingreso: cambia la contraseña inicial (temporal) y devuelve la sesión. Pide el correo, la contraseña inicial y la nueva |
| auth | `POST /auth/refresh` | Público (límite estricto) | Renueva el token de acceso |
| auth | `POST /auth/logout` | Público | Cierra la sesión en Keycloak |
| auth | `POST /auth/recuperar-password` | Público (límite estricto) | Keycloak envía el correo de cambio de contraseña |
| auth | `GET /auth/profile`, `GET /auth/uid` | Autenticado | Perfil y vínculo del usuario |
| auth | `POST /auth/tour-completado` | Autenticado | Marca el recorrido de bienvenida como terminado |
| citas | `GET /citas`, `GET /citas/:id` | Autenticado | Consulta con filtros (paciente, médico, sede, estado, canal, fechas) |
| citas | `POST /citas`, `PUT /citas/:id`, `POST /citas/:id/cancelar` | Recepción, médico, administrador | Crear, modificar y cancelar (valida choques; cancelar exige motivo) |
| citas | `GET /citas/disponibilidad` | Autenticado | Médicos y sedes disponibles por especialidad |
| agenda | `GET /agenda/config`, `PUT /agenda/config` | Lectura: autenticado. Cambio: administrador | Jornada y duración del turno |
| agenda | `PUT /agenda/medicos/:id/almuerzo` | Administrador | Horario de almuerzo de un médico |
| agenda | `GET`, `POST /agenda/bloqueos`, `DELETE /agenda/bloqueos/:id` | Lectura: autenticado. Cambio: administrador | Bloqueos de agenda |
| agenda | `GET /agenda/disponibilidad` | Autenticado | Turnos libres por médico y día (hasta 14 días) |
| pacientes | `GET /pacientes`, `GET /:id`, `GET /documento/:numero` | Autenticado | Consulta de pacientes |
| pacientes | `POST /pacientes` | Recepción, médico, administrador | Registro de pacientes |
| pacientes | `PUT /:id` | Recepción, administrador | Edición |
| pacientes | `DELETE /:id` | Administrador | Borrado lógico |
| especialidades, sedes | `GET`, `GET /:id`, `POST`, `PUT /:id` | Lectura: autenticado. Cambio: administrador | Catálogos |
| medicos | `GET`, `GET /:id` | Autenticado | Consulta de médicos |
| medicos | `POST /medicos` y asignación o retiro de especialidades y sedes | Administrador | Alta de médicos y sus asignaciones |
| empleados | `GET`, `GET /:id`, `POST` | Administrador | Listado y alta (crea el usuario en Keycloak) |
| empleados | `POST /:id/desactivar`, `/reactivar`, `/reiniciar-tour` | Administrador | Estado del empleado y recorrido de bienvenida |
| gamificacion | `GET /tour`, `GET /mi-progreso`, `POST /visitar` | Autenticado | Pasos del recorrido, avance propio y registro de uso |
| gamificacion | `GET /resumen` | Administrador | Avance de todos los empleados |
| audit | `GET /audit` | Administrador | Consulta paginada de la auditoría, con filtros |
| chatbot-docs | `GET`, `POST`, `DELETE /:archivo` | Administrador | Gestión de los PDF del chatbot |
| callcenter | `POST /callcenter/citas` | API key (`X-API-Key`), sin usuario | Crea una cita telefónica (integración con n8n y el agente de voz) |

Se eliminaron todas las rutas de `historias-clinicas`.

**Respuestas de error relevantes:** 400 (datos inválidos), 401 (sin sesión o credencial incorrecta), 403 (rol sin permiso, empleado no vinculado o desactivado), 404 (no existe), 409 (documento repetido o choque de horario), 413 (cuerpo demasiado grande), 429 (límite de peticiones), 502 (servicio externo no disponible).

---

## 6. Reglas de negocio principales

| Regla | Dónde se aplica |
|---|---|
| Un médico no puede tener dos citas activas que se solapen en la misma fecha | Al crear y al modificar citas, dentro de una transacción con candado por médico y fecha |
| Una cita cancelada o "no asistió" no ocupa el turno | Consulta de choques y disponibilidad |
| Cancelar exige motivo de al menos 3 caracteres | Servicio de citas (cualquier vía de cancelación) |
| La hora de fin debe ser posterior a la de inicio | Validación de la API y restricción en la base de datos |
| Una cita sin sede no se acepta | Estrategias de canal (presencial y telefónico) |
| Los turnos ya pasados no se ofrecen; el turno en curso sí | Disponibilidad del día actual |
| El médico puede agendar, cambiar y cancelar citas y registrar pacientes; no puede editar ni borrar pacientes | Middleware de roles |
| Ningún administrador puede desactivarse a sí mismo | Servicio de empleados |
| Un empleado desactivado o sin vínculo no puede iniciar sesión ni usar la API | Inicio de sesión y middleware de autenticación |
| Solo el administrador da de alta empleados, médicos y catálogos | Middleware de roles |
| El registro de auditoría guarda quién hizo cada cambio, salvo acciones del sistema | Disparadores y conexión por transacción |
| Un usuario no puede marcar como visitada una función de otro rol | Servicio de gamificación |
| Al completar el 100% de sus funciones, el recorrido se marca como completado | Servicio de gamificación |

---

## 7. Integraciones

### 7.1 Keycloak

- **Inicio de sesión:** el portal envía correo y contraseña al backend, que los presenta a Keycloak con el flujo *password grant* del cliente `cardenas-app`. El backend devuelve los tokens y el perfil del empleado.
- **Verificación:** cada petición a la API verifica el token localmente con las llaves públicas de Keycloak (sin consultar a Keycloak cada vez) y comprueba que el empleado exista y esté activo.
- **Alta de empleados:** el backend crea el usuario en Keycloak con la contraseña que define el administrador, marcada como temporal, y luego el registro en la base de datos. Si el registro falla, borra el usuario de Keycloak.
- **Primer ingreso:** con la contraseña temporal, Keycloak rechaza el inicio de sesión ("cuenta sin terminar de configurar") y la API responde 403 `CAMBIO_CONTRASENA_REQUERIDO`. El portal pide la contraseña nueva y llama a `POST /auth/cambiar-password-inicial`. Keycloak solo da esa respuesta si la contraseña inicial es correcta, así que la API la usa como comprobación antes de fijar la nueva.
- **Desactivación:** la API marca al empleado como inactivo, deshabilita su usuario en Keycloak y cierra sus sesiones. Si Keycloak falla, revierte el cambio en la base.
- **Recuperación de contraseña:** Keycloak envía el correo y aloja la página de cambio. Requiere SMTP en el realm.

### 7.2 Google Calendar

- Cada sede tiene su propio calendario. Las credenciales son una cuenta de servicio.
- Al crear, modificar o cancelar una cita, se crea, actualiza o elimina el evento en el calendario de su sede.
- Sincronización programada cada 15 minutos sobre los próximos 30 días: si un evento ya no existe en Google, la cita se marca como cancelada. Si Google no responde, la sede se omite; si faltan más de la mitad de los eventos de una sede, no se cancela nada y queda un aviso en el registro. Cada cancelación se confirma evento por evento.
- Las citas creadas directamente en Google Calendar no entran a la plataforma.

### 7.3 Integración de llamadas (n8n y agente de voz)

`POST /api/v1/callcenter/citas` recibe la cita, autenticada con `X-API-Key`. Busca o crea al paciente y reutiliza las validaciones de la creación manual. Contrato completo: `DocumentosProyecto/INTEGRACION_CALLCENTER.md`. El agente de voz en sí no se entrega.

### 7.4 Chatbot

La API reenvía al chatbot la subida y eliminación de PDF, con el secreto interno. El sitio público consulta `POST /buscar` directamente.

### 7.5 Notificaciones (WhatsApp y correo)

**Correo al paciente: implementado en parte (NOT-02 y NOT-03, 9 de diciembre de 2026).**
- La API avisa al paciente cuando su cita **se agenda**, **se reprograma** o **se cancela**:
  - envía con la misma cuenta SMTP que usa Keycloak (Gmail con contraseña de aplicación), mediante `nodemailer`;
  - solo avisa a pacientes con correo, que es opcional;
  - un cambio de cita se avisa solo si cambian la fecha, la hora, el médico o la sede; los cambios de estado no generan aviso.
- **Contenido del correo:** nombre del paciente, fecha, hora, especialista, especialidad, sede y modalidad, más el teléfono de la clínica (`CLINICA_TELEFONO`), si está definido. Por privacidad **no incluye** el motivo de la cita, el motivo de cancelación ni el documento.
- **Si el envío falla,** se registra el error y la cita queda igual.
- **Cancelaciones desde Google:** las citas que el cron de Calendar cancela porque su evento se borró en Google no generan aviso.
- **Archivos:**
  - `modules/citas/citas.avisos.js`: arma el mensaje y decide si se avisa;
  - `infrastructure/correo.js`: envío SMTP;
  - `infrastructure/avisosListeners.js`: escucha los eventos de citas.
- Se activa con `AVISOS_CORREO=true`.

**Pendientes:**
- Recordatorio antes de la cita (NOT-01 por correo): la clínica debe definir la anticipación y la autorización de tratamiento de datos.
- WhatsApp y SMS (NOT-01, NOT-04 a NOT-06).
- Registro de los mensajes enviados y su resultado (NOT-06): hoy solo queda en los registros de la API.

El correo de recuperación de contraseña lo sigue enviando Keycloak.

### 7.6 Sistema de historias clínicas de la clínica

**No implementada.** El commit que preparaba un proveedor de pacientes por documento no llegó a la versión final (sección 2.2).

---

## 8. Estado de la migración a Keycloak y PostgreSQL

| Área | Estado | Pendiente |
|---|---|---|
| Inicio, renovación y cierre de sesión | Hecho | — |
| Verificación de tokens en la API | Hecho | — |
| Alta de empleados en Keycloak | Hecho | La contraseña inicial es temporal y el empleado la cambia en su primer ingreso |
| Desactivación de empleados | Hecho | La API bloquea al empleado y deshabilita su usuario en Keycloak, con cierre de sesiones |
| Recuperación de contraseña | Hecho | Probada con Gmail (contraseña de aplicación) en el entorno de pruebas; configurar el mismo SMTP en el realm del servidor |
| Script del administrador inicial | Hecho | — |
| Dependencia de Supabase en el backend | Retirada | — |
| Esquema de base de datos | Hecho | `schema.sql` ya no usa funciones ni políticas de Supabase: la autorización la aplica la API. Probado en un PostgreSQL 17 limpio, con el recorrido de pruebas completo |
| Variable de conexión | Hecho | `DATABASE_URL`; se acepta el nombre anterior `SUPABASE_DATABASE_URL` |
| Actualización del panel de progreso | Hecho | Consulta periódica a la API cada 30 segundos; se retiró Supabase del frontend |
| Fechas y horas | Hecho | Las columnas de fecha y hora se guardan en UTC sin zona; la API ya las lee como UTC. Requisito: el servidor PostgreSQL debe usar la zona UTC. El esquema nuevo usa columnas con zona (`TIMESTAMPTZ`) |
| Keycloak en producción | Hecho (probado en local) | Carpeta `despliegue/`: modo `start`, publicado en `https://<dominio>/auth` detrás de Caddy (HTTPS automático), realm con las URLs del dominio, secreto nuevo de `cardenas-admin`, política de contraseñas y bloqueo por intentos. La consola de administración no se publica: se usa por túnel SSH. Falta probar el correo con el dominio real |
| Contenedores y configuración de producción | Hecho (probado en local) | API, chatbot y frontend en contenedores, en un solo dominio. Pasan las 10 pruebas del recorrido. Falta probarlo en el VPS (fase 3, en curso: ver 11.4) |
| Copias de seguridad | Hecho (probado en local) | Copia diaria de las dos bases y de los PDF del chatbot, 7 copias locales y copia externa cifrada (age + rclone). Restauración probada. Aviso por correo si una copia falla o no se hace (Healthchecks.io). Destino externo elegido: almacenamiento de objetos de Oracle; falta configurarlo en el VPS |
| Servidor (VPS) | En curso | Máquina creada (1 OCPU y 6 GB, por falta de capacidad para 2 y 12; ver 11.4) y preparada con `preparar-servidor.sh`. Pila desplegada en `https://cardenasvision.duckdns.org` con certificado válido, esquema y administrador inicial creados. Faltan la llave real de Groq, las sedes con su calendario, las copias externas, el monitoreo y las pruebas de uso |

---

## 9. Pacientes: datos mínimos (punto P6)

La versión 2 de los requerimientos indica que la plataforma **no registra pacientes**, porque sus datos viven en el sistema de la clínica. Para agendar y avisar, una cita igual necesita identificar a la persona. Por eso el equipo propuso guardar solo lo mínimo (punto P6).

**Aplicado el 9 de diciembre de 2026, pendiente de confirmar por la clínica:**
- El formulario de paciente nuevo pide documento (tipo y número), nombres, apellidos y teléfono, todos obligatorios, y correo opcional.
- La sede, la especialidad y el médico se eligen al agendar, con los datos reales de la base.
- Se retiraron del formulario el contacto de emergencia, la sede, la EPS y la especialidad: salían de listas fijas, incluían sedes que no existen y no se guardaban. También se retiró el botón ADRES, que solo mostraba un aviso.

La API sigue aceptando teléfono y correo como opcionales, por compatibilidad con la integración de llamadas; el teléfono obligatorio lo exige el formulario. La tabla `personas` conserva columnas que el portal ya no usa (`fecha_nacimiento`, `direccion`, `telefono_emergencia`). Cuando exista la integración con el sistema de la clínica, estos datos se tomarán de allí.

Falta definir con la clínica cómo se registra la autorización del paciente para el tratamiento de sus datos (Ley 1581 de 2012). También se necesitará para los avisos por WhatsApp (NOT-05).

---

## 10. Seguridad implementada

| Control | Implementación |
|---|---|
| Transporte | HTTPS en el servidor (proxy inverso); cabeceras de seguridad con helmet |
| Autenticación | Tokens de Keycloak verificados localmente en cada petición (firma, expiración, emisor y cliente); cuentas desactivadas bloqueadas en la API. En producción: contraseñas de mínimo 8 caracteres y distintas del correo, y bloqueo temporal tras 5 intentos fallidos. Contraseña inicial temporal. Desactivar a un empleado lo deshabilita también en Keycloak (que revela "cuenta deshabilitada" aunque la contraseña sea incorrecta; aceptado). Sin autenticación en dos pasos todavía |
| Autorización | Middleware de roles en cada ruta; el rol se toma del registro de empleado, no del cliente |
| Límites | 300 peticiones por 15 minutos por IP en la API; 10 intentos fallidos de ingreso, renovación o recuperación por 15 minutos |
| Entrada de datos | Validación con zod en cada ruta; límite de 1 MB en el cuerpo de las peticiones |
| Errores | Respuestas sin detalles internos fuera de `NODE_ENV=development` |
| Base de datos | Consultas parametrizadas; errores de datos del cliente responden 400 o 409 |
| Auditoría | Disparadores en las tablas críticas con el empleado que hizo el cambio |
| Recuperación de contraseña | Respuesta uniforme que no revela si el correo existe; redirección solo a orígenes autorizados |
| Chatbot | 20 consultas por minuto por IP; mensaje máximo de 500 caracteres; PDF validados por firma y tamaño (15 MB); secretos comparados en tiempo constante |

---

## 11. Configuración y operación

### 11.1 Variables de entorno

**Backend** (`backend/.env`, plantilla en `backend/.env.example`):

| Variable | Obligatoria | Descripción |
|---|:---:|---|
| `DATABASE_URL` | Sí | Cadena de conexión a PostgreSQL (se acepta también el nombre anterior `SUPABASE_DATABASE_URL`). La base debe usar la zona UTC |
| `KEYCLOAK_URL`, `KEYCLOAK_REALM`, `KEYCLOAK_CLIENT_ID` | Sí | Servidor de Keycloak, realm (`Cardenas`) y cliente del portal (`cardenas-app`) |
| `KEYCLOAK_ADMIN_CLIENT_ID`, `KEYCLOAK_ADMIN_CLIENT_SECRET` | Sí | Cliente de administración (`cardenas-admin`) y su secreto |
| `KEYCLOAK_ISSUER` | Solo en producción | Emisor público de los tokens (`https://<dominio>/auth/realms/Cardenas`) cuando `KEYCLOAK_URL` es la dirección interna (`http://keycloak:8080/auth`) |
| `PORT` | No | Puerto (por defecto 3000) |
| `NODE_ENV` | Recomendada | `production` en el servidor |
| `CORS_ORIGINS` | Sí en producción | Orígenes del frontend, separados por coma |
| `TIMEZONE` | No | Zona horaria de la clínica (por defecto `America/Bogota`) |
| `GOOGLE_CALENDAR_CREDENTIALS_PATH` o `GOOGLE_CALENDAR_CREDENTIALS` | No | Cuenta de servicio de Google |
| `GOOGLE_CALENDAR_AUTO_SYNC`, `GOOGLE_CALENDAR_SYNC_INTERVAL` | No | Activación y frecuencia de la sincronización |
| `CALLCENTER_API_KEY` | No | Clave de la integración de llamadas. Sin ella, ese endpoint queda cerrado |
| `AVISOS_CORREO` | No | `true` activa los avisos por correo al paciente (por defecto apagados) |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM` | Solo con avisos | Servidor de correo saliente. En producción son los mismos de Keycloak |
| `CLINICA_TELEFONO` | No | Teléfono de la clínica que aparece en el correo |
| `CHATBOT_URL`, `CHATBOT_INTERNAL_SECRET` | Sí (para gestionar documentos) | Servicio del chatbot y secreto compartido |

**Chatbot** (`chatbot/.env`): `GROQ_API_KEY`, `LLM_PROVIDER`, `OLLAMA_URL`, `OLLAMA_MODEL`, `CHATBOT_INTERNAL_SECRET`, `CHATBOT_CORS_ORIGINS`, `CHATBOT_RATE_LIMIT_MAX`, `CHATBOT_RATE_LIMIT_WINDOW`, `CHATBOT_TRUST_PROXY`, `CHATBOT_DOCS_FOLDER`, `CHATBOT_DB_PATH`, `CHATBOT_TRUST_PROXY`.

**Frontend** (`frontend/.env`): `VITE_API_URL` y `VITE_CHATBOT_URL`. En producción se compila con `/api` y `/chatbot` (mismo dominio).

**Producción** (`despliegue/.env`, no se versiona): dominio, contraseñas de las bases, administrador y secreto de Keycloak, SMTP, llave de Groq y secreto del chatbot. El `docker-compose` arma con ellas las variables de cada servicio. Ver `despliegue/.env.example`.

### 11.2 Instalación (resumen)

| Paso | Comando (carpeta) |
|---|---|
| Keycloak local (desarrollo) | `docker compose -f keycloak/docker-compose.yml up -d` (raíz). Importa el realm `Cardenas` |
| Dependencias del backend | `npm install` (`backend/`) |
| Crear el esquema y los datos de partida | `node scripts/migrate.js` (`backend/`) |
| Crear el administrador inicial | `node scripts/create-admin.js <correo> <contraseña> <nombres> <apellidos> <documento>` (`backend/`) |
| Iniciar la API | `npm start` (`backend/`) |
| Pruebas del backend | `npm test` (`backend/`) |
| Dependencias y compilación del frontend | `npm install` y `npx vite build` (`frontend/`) |
| Dependencias del chatbot | `pip install -r requirements.txt` (`chatbot/`) |
| Iniciar el chatbot | `uvicorn busqueda_pdf:app --port 8000` (`chatbot/`) |
| Preparar el servidor | `sudo bash despliegue/servidor/preparar-servidor.sh` en el VPS, y `bash servidor/generar-env.sh <dominio>` en `despliegue/` |
| Producción (VPS) | `docker compose up -d --build` en `despliegue/`, y luego `migrate.js` y `create-admin.js` dentro del contenedor de la API. Ver `despliegue/SERVIDOR.md` (pasos 1 a 10) y `despliegue/README.md` |

La guía del backend para desarrollo está en `backend/README.md`.

### 11.3 Operación

- **Un solo proceso** de la API y un solo proceso del chatbot. Los límites de peticiones se guardan en memoria.
- **Sincronización con Google** en el mismo proceso de la API, cada 15 minutos.
- **Registros:** cada contenedor los guarda en el servidor con rotación (10 MB por archivo, 5 archivos). Se consultan con `docker compose logs`. No hay almacenamiento centralizado de registros.
- **Monitoreo:** UptimeRobot revisa el portal, `GET /api/v1/salud` y Keycloak, y avisa por correo si alguno deja de responder. Healthchecks.io avisa si la copia diaria falla o no se hace.
- **Copias de seguridad:** el equipo las opera en el VPS. Todos los días a las 3:00 a. m. (hora Colombia) se copian la base de la plataforma, la de Keycloak y los PDF del chatbot. Se conservan 7 copias en el servidor y 30 días de copias cifradas fuera de él.
- **Actualizaciones:** el sistema instala solo los parches de seguridad. Si alguno exige reiniciar, el servidor se reinicia a las 3:30 a. m. (hora Colombia) y la plataforma vuelve a arrancar sola; el corte dura pocos minutos.

### 11.4 Servidor de producción

| Aspecto | Configuración |
|---|---|
| Proveedor y región | Oracle Cloud, región Colombia Central (Bogotá), con un solo *availability domain* (`AD-1`) |
| Cuenta | *Pay As You Go*, con una alerta de presupuesto de 1 USD. La máquina prevista está dentro del uso gratuito (*Always Free*), así que no se espera cobro. El cambio de cuenta da acceso a más capacidad y evita que Oracle recupere instancias gratuitas con poco uso de procesador |
| Máquina | `VM.Standard.A1.Flex` (Ampere, ARM64). Hoy tiene 1 OCPU y 6 GB de memoria; la meta es 2 OCPU y 12 GB, que se ampliará cuando Oracle tenga capacidad (**Edit → Shape**). Disco de 100 GB y 2 GB de *swap* |
| Sistema | Ubuntu 24.04, hora en UTC |
| Red | Red `cardenas-vcn` con subred pública e IPv4 pública. Entrada abierta: TCP 22 (SSH), TCP 80, TCP 443 y UDP 443 (HTTP/3). El firewall de Ubuntu repite esos puertos |
| Acceso | SSH solo con llave (sin contraseña ni ingreso como `root`), bloqueo de IP tras 5 intentos fallidos (fail2ban). La consola de Keycloak no se publica: se usa por túnel SSH |
| Dominio | `cardenasvision.duckdns.org` (subdominio gratuito de DuckDNS), actualizado cada 5 minutos; Caddy obtiene y renueva el certificado HTTPS de Let's Encrypt |
| Copias externas | Almacenamiento de objetos de Oracle (*bucket* `cardenas-respaldos`), cifradas con age. La llave privada la guarda el equipo fuera del VPS |

**Capacidad:** las máquinas Ampere gratuitas suelen estar agotadas. El 9 de diciembre Oracle respondió *Out of capacity* durante unas dos horas, incluso pidiendo 1 OCPU y 6 GB. Por eso la cuenta se pasó a *Pay As You Go*. Para verificar la tarjeta, Oracle hace una retención temporal de unos 100 USD (unos 320.000 COP) que el banco libera después: la tarjeta necesita ese cupo y tener habilitadas las compras internacionales. No sirven tarjetas prepago ni de un solo uso, porque la tarjeta queda como medio de pago permanente de la cuenta.

---

## 12. Riesgos, deuda técnica y pendientes

### 12.1 Seguridad

| Prioridad | Hallazgo | Acción |
|---|---|---|
| **Crítica** | El repositorio es público y tuvo versionados el archivo de entorno del backend y la llave de Google. Siguen en el historial | Rotar todas las credenciales y limpiar el historial |
| **Alta** | La carpeta `Documentos/` publica en el repositorio público el documento de requerimientos de la clínica y los checklists de pruebas | Decisión del equipo: se deja en el repositorio hasta el cierre del proyecto |
| **Alta** | `keycloak/realm-cardenas.json` incluye el secreto de ejemplo `cambia-este-secreto` para `cardenas-admin` | Generar un secreto nuevo en cada instalación; no reutilizar el del repositorio |
| Alta | El inicio de sesión usa el flujo *password grant*: la contraseña pasa por el backend. Keycloak recomienda el flujo de código con PKCE | Evaluar el cambio al flujo estándar antes de producción |
| Media | Los tokens de acceso y de renovación se guardan en `localStorage`; un fallo de tipo XSS podría robarlos | Mantener la protección contra XSS; evaluar el flujo estándar de Keycloak |
| Resuelto | Dependencias del frontend con versión `*` (`clsx`, `motion`, `tailwind-merge`) | Fijadas el 9 de diciembre en las versiones instaladas |
| Media | La cuenta de Oracle tiene una tarjeta de crédito como medio de pago | Mantener la alerta de presupuesto y crear solo recursos *Always Free*. Definir quién responde por la tarjeta y si la clínica la reemplaza por la suya |

### 12.2 Funcional

| Hallazgo | Acción |
|---|---|
| Datos mínimos del paciente aplicados por el equipo (sección 9) | Confirmar con la clínica y definir el registro de la autorización de tratamiento de datos |
| Las funciones de los commits que no llegaron a la versión final (sección 2.2) | Rehacerlas sobre la estructura actual si se necesitan |
| El adjunto de documentos en citas no está implementado: el campo está oculto (`PERMITIR_ADJUNTO` en `CitaModal.jsx`) | Implementar el almacenamiento si la clínica lo necesita |
| Avisos por correo implementados (agendada, reprogramada, cancelada); faltan el recordatorio, WhatsApp y el registro de envíos | Recordatorio cuando la clínica defina anticipación y autorización; WhatsApp según NOT-01 y NOT-04 a NOT-06 (sección 7.5) |
| La agenda ofrece turnos los sábados y domingos: la configuración tiene jornada, pero no días de atención | Confirmar los días de atención de la clínica y agregarlos a la configuración |

### 12.3 Calidad y mantenimiento

| Hallazgo | Acción |
|---|---|
| Pruebas: 13 archivos con 69 pruebas unitarias en el backend, todas pasan. No hay pruebas automáticas de integración ni del frontend. El 8 de diciembre se hizo un recorrido manual de punta a punta con Keycloak local (inicio de sesión por rol, registro de pacientes, agendamiento, cancelación y desactivación de empleados) | Automatizar ese recorrido como pruebas de integración con un Keycloak de prueba |
| Frontend: un único paquete de 1,2 MB e imágenes de portada de 1,3 a 1,6 MB | Dividir el código y optimizar las imágenes |
| Sin pruebas de carga | Antes de la entrega (requerimiento NF-12) |

### 12.4 Alcance pendiente

- Aplicar las tres migraciones del 7 de diciembre en la base de desarrollo (hoy todavía tiene la tabla de historias clínicas y las 22 funciones de gamificación activas), con respaldo previo.
- Desplegar en el VPS de Oracle (sección 11.4): obtener la máquina, preparar el servidor, levantar la pila, configurar las copias externas y el monitoreo, y hacer las pruebas de uso. Pendientes del equipo: llave de Groq, subdominio, cuenta de servicio de Google Calendar y llave de cifrado de las copias.
- Confirmar con la clínica los datos mínimos del paciente y la autorización de tratamiento de datos (sección 9).
- Integración con el sistema de historias clínicas (INT-01 a INT-04), pendiente de información.
- Notificaciones por WhatsApp Business (NOT-01 a NOT-06).
- Agente de voz: fuera de la entrega; solo se prepara el punto de conexión de citas.
