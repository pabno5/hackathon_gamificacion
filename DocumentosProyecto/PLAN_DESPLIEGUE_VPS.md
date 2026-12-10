# Plan de trabajo — Despliegue en VPS

**Uso interno del equipo. No enviar al cliente.**
**Fecha:** 8 de diciembre de 2026 · **Código base:** rama `Union`, commit `6178cb8f`

---

## 0. Decisiones tomadas

| Tema | Decisión |
|---|---|
| Dónde se despliega | VPS en línea controlado por el equipo, en lugar del servidor de la clínica (por incumplimiento del cliente) |
| Proveedor | Oracle Cloud Always Free (ARM). Pendiente de confirmar (sección 6) |
| Dirección web | Subdominio gratuito (DuckDNS u otro similar), con HTTPS |
| Base de datos de la aplicación | PostgreSQL dentro del VPS de Oracle, en la misma instancia que la base de Keycloak (dos bases separadas). Se deja de usar Supabase |
| Autenticación | Keycloak en el VPS |
| Chatbot | Sigue en la página pública. Se despliega en el mismo VPS, con un límite de memoria, porque el modelo de lenguaje corre en Groq (fuera del servidor). Si en la fase 3 no cabe, o si después se pasa a un modelo local, se mueve a un servidor de IA aparte (previsto por el equipo) |
| Documentos del cliente en `Documentos/` | Se quedan en el repositorio por ahora. Al cerrar el proyecto, el equipo hace una copia de seguridad completa y borra todo antes de entregarlo al cliente |
| Notificaciones por WhatsApp | Se posponen. Se documentan como pendientes |

### 0.1 Arquitectura objetivo

| Componente | Dónde | Notas |
|---|---|---|
| Caddy (proxy inverso y HTTPS automático) | VPS | Único punto expuesto: puertos 80 y 443 |
| Frontend (archivos estáticos) | VPS, servido por Caddy | Se compila con la URL pública de la API |
| API (Node.js) | VPS, contenedor | Solo accesible a través de Caddy |
| Keycloak | VPS, contenedor | En modo producción, detrás de Caddy |
| PostgreSQL | VPS, contenedor con volumen persistente | Una instancia con dos bases: `cardenas_app` (aplicación) y `keycloak` (identidades), cada una con su propio usuario de permisos mínimos. No expuesta a internet |
| Copias de seguridad | VPS y fuera del VPS | Volcado diario de las dos bases, con copia en el almacenamiento de objetos de Oracle (20 GB gratis) u otra cuenta |
| Google Calendar | Nube de Google | Cuenta de servicio con llave nueva |
| Chatbot (FastAPI y búsqueda en documentos) | VPS, contenedor con límite de memoria (2 GB) | El modelo de lenguaje corre en Groq. Uso estimado: 1 a 1,5 GB de RAM |

Todo se orquesta con Docker Compose. Las imágenes de Keycloak, Node, PostgreSQL y Caddy existen para ARM64, que es la arquitectura de Oracle Ampere.

---

## 1. Fase 1 — Revisión profunda del estado actual

**Objetivo:** saber exactamente qué funciona, qué falla y qué dicen los documentos que no se cumple, antes de tocar código.

| # | Tarea | Cómo |
|---|---|---|
| 1.1 | Levantar la aplicación completa en local | Keycloak y PostgreSQL local en contenedores, API y frontend. Sirve también para comprobar qué falla del esquema fuera de Supabase |
| 1.2 | Recorrido funcional por rol | Recepción, médico y administrador: login, recuperación de contraseña, citas, agenda, pacientes, administración, gamificación y dashboard |
| 1.3 | Revisión de código de los 16 commits integrados | Seguridad y errores en Keycloak, agendamiento, flujo de citas y pantallas nuevas |
| 1.4 | Matriz de brechas: documentos frente a código | Cada requerimiento de Requerimientos v2, Documento técnico y Descripción técnica, marcado como cumple, parcial o no cumple |
| 1.5 | Inventario de dependencias de Supabase | Esquema (`auth.uid()`, `auth.users`, políticas de seguridad por fila), tiempo real del panel, variables y scripts |

**Entregable:** informe de estado con la matriz de brechas y la lista priorizada de correcciones para la fase 2.

---

## 2. Fase 2 — Correcciones

La lista definitiva sale de la fase 1. Esto es lo que ya sabemos.

### 2.1 Obligatorio para poder desplegar

| # | Corrección | Quién |
|---|---|---|
| 2.1.1 | **Credenciales nuevas.** El repositorio es público y tiene en el historial la llave de Google y las de Supabase. Crear una **llave nueva de la cuenta de servicio de Google** y borrar la anterior. Al dejar de usar Supabase, **pausar o borrar el proyecto viejo** cuando el despliegue funcione | Equipo (requiere acceso a las cuentas) |
| 2.1.2 | **Esquema portable a PostgreSQL estándar:** retirar `auth.uid()`, `auth.users` y las políticas de seguridad por fila (la API controla los permisos), incorporar las tres migraciones del 7 de diciembre, eliminar la tabla `documentos` y pasar las columnas de fecha y hora a `TIMESTAMPTZ` (hallazgo N1). Probarlo en un PostgreSQL local limpio con `TimeZone=UTC`. **Hecho** (ver 2.4) | Claude |
| 2.1.2b | ~~Renombrar `SUPABASE_DATABASE_URL` a `DATABASE_URL` (aceptando la anterior por compatibilidad) y retirar `@supabase/supabase-js` del frontend~~ **Hecho** | Claude |
| 2.1.3 | Keycloak en modo producción: `start` en lugar de `start-dev`, nombre de host del dominio, HTTPS a través de Caddy, URLs de redirección del dominio y un secreto nuevo para `cardenas-admin`. **Hecho** (ver 2.4); falta probar el correo con el dominio real en la fase 3 | Claude |
| 2.1.4 | Correo saliente de Keycloak (SMTP) para la recuperación de contraseña. Opciones gratuitas: contraseña de aplicación de Gmail o un servicio con plan gratis. **Decidido y probado en local** (8 de diciembre): Gmail (`smtp.gmail.com`, puerto 587, StartTLS) con contraseña de aplicación de la cuenta nueva del proyecto. En el VPS se repite la misma configuración en el realm | Equipo crea la contraseña de aplicación; Claude configura |
| 2.1.5 | Contenedores: Dockerfile de la API y del chatbot, compilación del frontend, y un `docker-compose` de producción con Caddy, API, chatbot, Keycloak y PostgreSQL (con el script que crea las dos bases y sus usuarios) . **Hecho** (ver 2.4) | Claude |
| 2.1.6 | Variables de producción: `NODE_ENV=production`, `CORS_ORIGINS` con el dominio, `VITE_API_URL` con la URL pública, `TIMEZONE` . **Hecho**: las pone el `docker-compose` de producción | Claude |
| 2.1.7 | ~~Panel de progreso: reemplazar Supabase Realtime por consulta periódica a la API~~ **Hecho** el 8 de diciembre (cada 30 segundos) | Claude |
| 2.1.8 | Chatbot en contenedor para ARM64: verificar que sus dependencias (torch, faiss-cpu) instalen en ARM y actualizar `python-multipart` . **Hecho** (ver 2.4) | Claude |
| 2.1.9 | **Copias de seguridad (obligatorio):** como la aplicación y los datos quedan en la misma máquina, perder el VPS sería perderlo todo. Volcado diario de las dos bases (`pg_dump`), 7 copias locales y copia diaria fuera del VPS. Incluye un procedimiento de restauración probado . **Hecho** (ver 2.4); falta elegir el destino externo y hacer la prueba 3.5b en el VPS | Claude configura; el equipo elige dónde se guarda la copia externa |

### 2.2 Lo que los documentos dicen y la aplicación no cumple

| Requerimiento o punto | Situación | Propuesta |
|---|---|---|
| AU-07 Autenticación en dos pasos | No configurada | Activar OTP en Keycloak, obligatoria para administradores. Con el inicio de sesión actual (*password grant* a través de la API), el código de un solo uso y su registro necesitan pantallas propias en el portal; conviene hacerlo junto con el cambio al flujo estándar con PKCE (2.3), donde Keycloak los resuelve en su propia página |
| ~~Política de contraseñas y bloqueo por intentos (Documento técnico §4.2)~~ | Configurados en el realm de producción | **Hecho** (8 dic, ver 2.4) |
| ~~Desactivar empleado (Documento técnico §4.3)~~ | Se deshabilita también en Keycloak | **Hecho** (9 dic, ver 2.4) |
| AU-06 Completar el perfil en el primer acceso | No existe | Confirmar si sigue vigente; si no, retirarlo de los documentos |
| ~~Contraseña inicial (Documento técnico §4.3)~~ | Es temporal: el empleado la cambia en el primer ingreso | **Hecho** (9 dic, ver 2.4) |
| P6 Pacientes con datos mínimos | Se guarda el formulario completo | Decidir qué campos se conservan |
| ~~Búsqueda de pacientes por tipo y número~~ | Se busca por número | **Descartado**: el documento es único por número (ver 2.4) |
| ~~Mensajes emergentes de inicio y cierre de sesión~~ | Rehechos | **Hecho** (9 dic, ver 2.4) |
| ~~Campo de archivo adjunto en citas~~ | Oculto | **Hecho** (9 dic, ver 2.4) |
| CIT-11 Recordatorios por correo | No implementados | Confirmar si entran en esta etapa o se posponen con WhatsApp |
| NF-06 HTTPS, NF-14 copias, monitoreo (Documento técnico §11) | Dependen del despliegue | Se resuelven en 2.1 y en la fase 3 |
| ~~`backend/README.md`~~ | Reescrito | **Hecho** (9 dic, ver 2.4) |
| ~~Dependencias del frontend con versión `*`~~ | Fijadas | **Hecho** (9 dic, ver 2.4) |
| Tabla `documentos` sin uso | ~~Sobra en el esquema~~ | **Hecho**: retirada del esquema nuevo |

### 2.3 Para evaluar (no bloquean el despliegue)

- Cambiar el inicio de sesión de *password grant* al flujo estándar con PKCE (Keycloak lo recomienda; es un cambio mayor del frontend).
- Dividir el paquete del frontend y optimizar las imágenes de la portada (carga más rápida).

### 2.4 Avance

| Fecha | Tarea | Resultado |
|---|---|---|
| 8 dic | 2.1.2 Esquema portable | `backend/config/schema.sql` reescrito para PostgreSQL estándar. Sin `auth.uid()`, sin seguridad por fila y sin la tabla `documentos`. Incluye la agenda, el actor de auditoría y las tres migraciones del 7 de diciembre. Columnas de momento en `TIMESTAMPTZ` e identificadores con `gen_random_uuid()`, sin extensiones. Se borraron `scripts/migration_agenda.sql` y `scripts/migration_audit_actor.sql`, que ya están incorporados |
| 8 dic | Migraciones incorporadas | `migrate.js` crea el esquema y el seed en una transacción. Después aplica las migraciones pendientes de `config/migrations/`, cada una en su transacción, y las registra en `schema_migrations`. Si encuentra una base heredada sin ese control (la de Supabase), se detiene sin tocarla. Avisa si la base no usa `TimeZone=UTC` |
| 8 dic | 2.1.2b `DATABASE_URL` | La API, `migrate.js` y `create-admin.js` leen `DATABASE_URL` y aceptan `SUPABASE_DATABASE_URL`. Se actualizó `backend/.env.example` |
| 8 dic | Prueba | En PostgreSQL 17 limpio (Docker): la instalación, la segunda ejecución y el seed solo funcionan; una migración que falla se revierte. Con una segunda API apuntando a esa base pasó el recorrido completo de la tabla 7.2, salvo el chatbot. La prueba 9 da 2 funciones para el médico. Horas correctas (diferencia de 0 s con la hora real). La estructura resultante coincide con la de desarrollo, salvo los cambios buscados. Backend: 50 de 50 pruebas |
| 8 dic | Documento único por número | Decisión del equipo; ver el párrafo al final de esta sección |
| 8 dic | 2.1.3 Keycloak en producción | Carpeta `despliegue/`: `docker-compose.yml` con PostgreSQL 17 (crea las bases `cardenas_app` y `keycloak`, cada una con su usuario), Keycloak en modo `start` bajo `https://<dominio>/auth` y Caddy con HTTPS automático. Realm de producción con las URLs del dominio, SMTP y secreto de `cardenas-admin` tomados del `.env`, política de contraseñas (8 caracteres, distinta del correo), bloqueo temporal tras 5 intentos fallidos y registro público desactivado. La consola de administración y el realm `master` no se publican (se entra por túnel SSH). La API acepta `KEYCLOAK_ISSUER` porque llama a Keycloak por la red interna. Guía en `despliegue/README.md` |
| 8 dic | Prueba | La pila completa en el equipo de desarrollo con `DOMINIO=localhost`: Keycloak queda sano, emite tokens con el emisor público y no reimporta el realm al reiniciar. Caddy devuelve 404 en la consola y en el realm `master`. Con una API apuntando a esa pila pasó el recorrido completo, salvo el chatbot. La política rechaza una contraseña igual al correo y el bloqueo actúa tras 5 intentos y se levanta solo. Backend: 55 de 55 pruebas |
| 8 dic | Fallo corregido | Al crear un empleado con una contraseña que no cumple la política, la API devolvía el mensaje de Keycloak en inglés. Ahora responde 400 en español (por ejemplo, "La contraseña no puede ser igual al correo") |
| 8 dic | 2.1.5 Contenedores | Imágenes de la API (Node 22), del chatbot (Python 3.11, torch solo para CPU y el modelo de embeddings incluido) y de Caddy con el frontend compilado. Todo en un solo dominio: `/api` para la API, `/chatbot/buscar` para el chatbot, `/auth` para Keycloak y el resto para el frontend. Caddy no publica la administración de documentos del chatbot, que la API usa por la red interna. Los PDF del chatbot quedan en un volumen. Límites de memoria: API 512 MB, Keycloak 1,5 GB, chatbot 2 GB. En reposo la pila usa cerca de 1,2 GB |
| 8 dic | 2.1.6 Variables de producción | `NODE_ENV=production`, `CORS_ORIGINS` y `KEYCLOAK_ISSUER` con el dominio, `TIMEZONE=America/Bogota`, y el frontend compilado con `/api` y `/chatbot` (mismo dominio). La llave de Google Calendar va en `despliegue/credentials/` (no se versiona); sin ella la sincronización queda apagada |
| 8 dic | 2.1.8 Chatbot | Dependencias actualizadas: `python-multipart` 0.0.20 (cierra la vulnerabilidad), FastAPI 0.115, uvicorn 0.34 y pydantic 2.10. Se fijó `httpx` 0.27 porque `groq` 0.9 no arranca con la 0.28. Las rutas de los PDF y del índice se pueden configurar. En ARM64 (emulado en el equipo de desarrollo) todas las dependencias instalan con paquetes para aarch64, incluidos torch y faiss-cpu; falta terminar la imagen y probar que arranca (se repite el 9 de diciembre) |
| 8 dic | 2.1.9 Copias de seguridad | Servicio `respaldo` en el `docker-compose`: copia diaria a las 3:00 a. m. de las dos bases (`pg_dump`), de los roles y de los PDF del chatbot, con sumas de verificación. Conserva 7 copias locales. La copia externa sale cifrada con age (la llave privada la guarda el equipo, no el VPS) y se sube con rclone a cualquier destino (por ejemplo, el almacenamiento de objetos de Oracle); se conservan 30 días. Script de restauración que verifica las sumas y pide confirmación. Guía en `despliegue/README.md` |
| 8 dic | Prueba de copias | En local, la primera copia se hace al arrancar. Después se borraron las citas, se agregó una persona y se alteraron los usuarios de Keycloak; la restauración devolvió todo al estado de la copia y el recorrido completo volvió a pasar. La copia externa cifrada no se puede leer sin la llave; descifrada, las sumas coinciden. La retención borra las copias más antiguas |
| 9 dic | Desactivar en Keycloak (A5) | Al desactivar a un empleado, la API también deshabilita su usuario en Keycloak y cierra sus sesiones; al reactivarlo, lo habilita. Si Keycloak falla, el cambio en la base se revierte. Un empleado desactivado sigue viendo "Tu cuenta está desactivada" (M4). Keycloak indica que la cuenta está deshabilitada aunque la contraseña sea incorrecta: alguien que pruebe un correo sabría que es de un empleado desactivado. Se acepta porque la información es poca y el límite de intentos frena las pruebas masivas |
| 9 dic | Contraseña inicial temporal (A4) | El empleado nuevo se crea con contraseña temporal. En su primer ingreso, el portal le pide una contraseña nueva en la misma pantalla (`POST /auth/cambiar-password-inicial`) y entra; la inicial deja de servir. La API comprueba la contraseña inicial con Keycloak antes de cambiarla y aplica la política (8 caracteres, distinta del correo y de la inicial). El administrador inicial (`create-admin.js`) conserva una contraseña definitiva |
| 9 dic | Prueba | En la pila de despliegue local: 16 comprobaciones del flujo (pedir el cambio, rechazar la contraseña actual equivocada, la igual al correo y la igual a la inicial, entrar con la nueva, desactivar con cierre de sesiones, reactivar) y el recorrido completo de 10 pruebas pasan. En el navegador, el primer ingreso pide la contraseña nueva, rechaza una confirmación distinta y entra al portal. Backend: 60 de 60 pruebas |
| 9 dic | Mensajes y aviso legal | El portal vuelve a mostrar "Sesión iniciada" y "Sesión cerrada", y los avisos de la agenda (cita creada, actualizada o cancelada, errores) salen como notificaciones en lugar de ventanas del navegador. Las dos ventanas del chatbot muestran el aviso legal (BOT-06, M7): apoyo administrativo, no reemplaza el criterio médico |
| 9 dic | Limpieza | El campo de archivo adjunto de citas queda oculto, porque la API no guarda archivos; las citas antiguas que tengan un enlace lo siguen mostrando. `backend/README.md` reescrito (PostgreSQL, Keycloak, migraciones, primer administrador, pruebas) y retirado `backend/SUPABASE_SETUP.txt`, que describía Supabase y Firebase. `clsx`, `motion` y `tailwind-merge` fijados en las versiones instaladas |
| 9 dic | Preparación de la fase 3 | Guía paso a paso `despliegue/SERVIDOR.md` (instancia, red, subdominio, variables, copia externa en Oracle Object Storage, prueba de restauración y monitoreo). Scripts en `despliegue/servidor/`: `preparar-servidor.sh` (actualizaciones automáticas, SSH solo con llave, cortafuegos 80/443 respetando las reglas de Oracle, fail2ban, swap, Docker con rotación de logs), `generar-env.sh` (todas las contraseñas al azar) y `actualizar-duckdns.sh`. Ruta pública `GET /api/v1/salud` para el monitoreo y aviso de copias fallidas o ausentes con Healthchecks.io (`RESPALDO_AVISO_URL`). Probado: shellcheck sin avisos y 30 comprobaciones en Ubuntu 24.04 (generador, cortafuegos con reglas tipo Oracle, SSH, fail2ban); aviso de copia correcta y fallida en la pila local |
| 9 dic | Corrección | `.env.example` recomendaba `openssl rand -base64 24`: un `/` en la contraseña de la base rompe `DATABASE_URL`. Ahora se usa hexadecimal (`openssl rand -hex 24`) |
| 9 dic | Datos mínimos del paciente (P6, A2) | El equipo eligió la opción mínima, pendiente de confirmar por la clínica. El formulario de paciente nuevo pide documento, nombres, apellidos y teléfono, más el correo como opcional. Se quitaron el contacto de emergencia, la sede, la EPS y la especialidad (listas fijas que no se guardaban) y el botón ADRES. Probado en el VPS: un paciente sin correo se registra y pasa a agendar. Backend: 60 de 60 pruebas |
| 9 dic | Avisos por correo al paciente (NOT-02, NOT-03) | La API avisa por correo cuando una cita se agenda, se reprograma (cambio de fecha, hora, médico o sede) o se cancela. Usa el mismo SMTP de Keycloak con `nodemailer`. Solo avisa a pacientes con correo. El mensaje no incluye el motivo, el motivo de cancelación ni el documento. Si el envío falla, la cita queda igual. Se activa con `AVISOS_CORREO=true`. Falta el recordatorio previo, que depende de la anticipación y la autorización que defina la clínica. Backend: 69 de 69 pruebas. Probado en el VPS con el paciente de prueba (correo de la cuenta del equipo): un cambio de estado no generó aviso, y reprogramar, cancelar y agendar enviaron un correo cada uno; Calendar se actualizó a la par |
| 9 dic | Chatbot en Railway | Por costo y memoria del VPS, el chatbot pasó a un servicio aparte en Railway, con Ollama como modelo de lenguaje. El sitio público lo consulta directamente y la API lo llama con el secreto compartido (`CHATBOT_URL` y `CHATBOT_INTERNAL_SECRET` en `.env`). Se retiró el contenedor del chatbot del VPS (la memoria usada bajó a 1,4 GB) y sus PDF de las copias de seguridad. Probado en producción: la pregunta desde el sitio público se responde en unos 2 segundos y la API lista los documentos de Railway |
| 8 dic | Prueba | La pila completa en local (`DOMINIO=localhost`), por HTTPS a través de Caddy: pasan las 10 pruebas del recorrido, incluida la 10 (subir, listar y borrar un PDF del chatbot). El portal compilado funciona en el navegador: ingreso, panel de inicio y agenda, sin errores en la consola. La consulta pública del chatbot busca en los PDF; la respuesta del modelo queda pendiente de la llave real de Groq. Caddy devuelve 404 en la administración del chatbot, en su documentación y en la consola de Keycloak. `migrate.js` corre dentro del contenedor de la API |

**Documento único por número (8 de diciembre):** por decisión del equipo: en Colombia un número de documento no se repite entre tipos (la TI y la CC de una persona comparten número), el documento es único por número sin importar el tipo. La API ya validaba así; se corrigió el esquema, que permitía repetir el número con otro tipo. Para cambiar de TI a CC al cumplir 18 años se edita el tipo del mismo registro. La migración `2026-12-09_documento_unico_por_numero.sql` lo aplica en bases que tenían la regla por tipo; si encuentra un número repetido, falla sin cambiar nada (probado). La instalación nueva ya la trae. Backend: 53 de 53 pruebas.

---

## 3. Fase 3 — Despliegue y pruebas de uso

| # | Tarea |
|---|---|
| 3.1 | Crear la instancia en Oracle (ARM, Ubuntu), con 2 núcleos y 8 a 12 GB de RAM. Guía: `despliegue/SERVIDOR.md`. **En curso (9 dic):** región Bogotá (un solo *availability domain*). Oracle respondió *Out of capacity* unas dos horas, también con 1 núcleo y 6 GB. La cuenta se pasó a *Pay As You Go*; la verificación retiene unos 100 USD en la tarjeta, que el banco libera después. **Hecho:** máquina creada con 1 núcleo y 6 GB (Ubuntu 24.04.5, aarch64, disco de 100 GB); se ampliará a 2 núcleos y 12 GB cuando haya capacidad |
| 3.2 | Endurecer el servidor: acceso solo con llave SSH, cortafuegos (reglas de Oracle y del sistema) con 22, 80 y 443, actualizaciones automáticas de seguridad y bloqueo de intentos de acceso repetidos. **Hecho (9 dic):** `preparar-servidor.sh` corrió sin errores en unos 4 minutos. Comprobado tras reiniciar: SSH rechaza contraseñas y `root`, fail2ban activo, reglas 80/443 TCP y 443 UDP antes del REJECT de Oracle, 2 GB de swap, zona UTC, Docker 29.10 y Compose 5.8 sin `sudo` |
| 3.3 | Registrar el subdominio gratuito apuntando a la IP pública. **Hecho (9 dic):** `cardenasvision.duckdns.org`, actualizado cada 5 minutos desde el VPS. El token se escribió directamente en el servidor con `poner-secreto.sh` (nuevo), sin pasar por el chat. `.env` de producción generado; faltan la llave de Groq y el correo saliente |
| 3.4 | Instalar Docker y desplegar el `docker-compose` de producción; Caddy obtiene el certificado HTTPS. **Hecho (9 dic):** construcción de unos 6 minutos en 1 OCPU; los seis servicios sanos; certificado de Let's Encrypt; `/api/v1/salud` responde `ok`. La imagen del chatbot (2,2 GB) compiló y arrancó en ARM64. Memoria en uso: 2,6 de 5,8 GB. Groq con llave provisional hasta tener la real |
| 3.5 | Crear el esquema y los datos de partida, el administrador inicial, las sedes con su calendario de Google y datos de prueba sintéticos. **En curso:** esquema creado (16 tablas, 3 roles, datos de partida); administrador inicial creado (la contraseña la escribió el equipo directamente en el servidor); el correo de recuperación de contraseña llegó con el enlace del dominio, y el administrador entró al portal y recorrió el tour. Google Calendar conectado: cuenta de servicio del proyecto `cardenas-portal`, calendario de la Sede Principal compartido con ella. Prueba directa de crear y borrar un evento: correcta. **Fallo corregido:** la API (usuario `node`, uid 1000) no podía leer la llave con permisos 600 del usuario `ubuntu` (uid 1001 en la imagen de Oracle); se documentaron los permisos en `SERVIDOR.md`. **Prueba de punta a punta desde el portal (9 dic):** con el administrador se creó un empleado médico inventado (la contraseña temporal la escribió el equipo), se registró como médico de Optometría en la Sede Principal, con almuerzo de 12:00 a 13:00, y se agendó una cita para un paciente inventado (CC 999000111). La agenda ofreció de 6:00 a. m. a 4:30 p. m. sin el almuerzo, y la cita se creó en Google Calendar (`[Calendar] evento creado`); el equipo la vio en el calendario de la sede. Observaciones: (1) el formulario de paciente nuevo pide sede, EPS, especialidad y nombre del contacto de emergencia con listas fijas (incluye sedes que no existen) y esos datos no se guardan; resuelto el mismo día con la opción mínima de P6 (ver 2.4). (2) El portal registra en la consola un 403 de `/gamificacion/visitar` cuando el administrador usa una función de recepción; el código ya lo ignora a propósito y no afecta el uso |
| 3.5b | Probar una restauración completa desde la copia externa |
| 3.6 | Monitoreo de disponibilidad gratuito con alerta por correo. **Preparado**: UptimeRobot sobre el portal, `/api/v1/salud` y Keycloak; Healthchecks.io para las copias |
| 3.7 | Pruebas de uso: recorrido por rol con los checklists de pruebas ya preparados, pruebas desde celular y computador, verificación de HTTPS y cabeceras, y una prueba de carga corta |
| 3.8 | Registrar resultados y corregir lo que falle |

**Solo datos sintéticos** hasta completar la auditoría de seguridad (Ley 1581 de 2012).

---

## 4. Fase 4 — Actualización de documentos

| Documento | Cambios |
|---|---|
| Requerimientos y Alcance | Despliegue en VPS del equipo en lugar del servidor de la clínica; chatbot; WhatsApp pospuesto; costos; lo que ya no se pide a la clínica (servidor, IP fija) |
| Documento técnico | Arquitectura en VPS con PostgreSQL y Keycloak (las decisiones D2 y D3 se mantienen; D1 cambia de "servidor de la clínica" a "VPS del equipo"); contenedores y Caddy; conexiones; responsabilidades (el equipo opera la infraestructura); límites; costos |
| Descripción técnica del software | Estado después de las correcciones; despliegue; variables; riesgos resueltos |
| Manual de usuario | Dirección del portal, pantallas de Keycloak, cambios de la fase 2 |

---

## 5. Costos estimados

Tasa de COP 4.000 por dólar. Precios públicos de diciembre de 2026, a confirmar.

| Concepto | USD/mes | COP/mes | Nota |
|---|---|---|---|
| VPS Oracle Always Free (2 núcleos ARM, 12 GB) | 0 | 0 | Incluye PostgreSQL, Keycloak, API, chatbot y Caddy. Límite gratuito vigente según reportes de 2026 |
| Almacenamiento de objetos de Oracle (copias) | 0 | 0 | 20 GB gratis |
| Modelo de lenguaje del chatbot (Groq) | 3–26 | 12.000–104.000 | Para 3.000 a 30.000 consultas al mes (≈ USD 9 con 10.000), según la estimación del 19 de noviembre |
| Subdominio gratuito | 0 | 0 | |
| Correo saliente (plan gratuito) | 0 | 0 | |
| **Total** | **≈ 3–26** | **≈ 12.000–104.000** | Solo el consumo de Groq |

### 5.1 Si después se quiere pagar Oracle

Oracle cobra la máquina ARM por uso: **USD 0,01 por núcleo por hora** y **USD 0,0015 por GB de RAM por hora**, y descuenta el uso gratuito del mes.

| Opción | Cálculo (730 h/mes) | USD/mes | COP/mes |
|---|---|---|---|
| Cuenta de pago con la misma máquina (2 núcleos, 12 GB) | Dentro del uso gratuito | 0 | 0 |
| Cuenta de pago con 4 núcleos y 24 GB | USD 55,5 brutos, menos USD 28,5 del uso gratuito | ≈ 27 | ≈ 108.000 |

**Por qué pagar aunque la máquina quepa en lo gratuito:** pasar a cuenta de pago (sin cambiar la máquina) da prioridad para obtener capacidad y evita la política de Oracle de recuperar instancias gratuitas con poco uso de procesador, que es un riesgo real para una aplicación con poco tráfico. Hay reportes de que las cuentas de pago conservan gratis 4 núcleos y 24 GB, pero no está confirmado oficialmente. Verificar ambos puntos en la documentación de Oracle antes de decidir.

---

## 6. Pendiente de confirmar por el equipo

1. ~~Chatbot~~ — Decidido: sigue, en el mismo VPS si cabe.
2. ~~**Cuenta de Oracle**~~ — Creada (8 de diciembre). Se usa en la fase 3.
3. **Llave nueva de Google:** el equipo creó una cuenta de Google nueva para el proyecto (8 de diciembre). Falta crear en ella la cuenta de servicio de Calendar y su llave, y compartir los calendarios de las sedes. Ya no hace falta un proyecto nuevo de Supabase: la base va dentro de Oracle.
4. ~~**Correo saliente**~~ — Decidido: Gmail con contraseña de aplicación de la cuenta nueva (configurado y probado en local el 8 de diciembre).
5. **Recordatorios por correo (CIT-11):** ¿en esta etapa o después?
6. **Datos de pacientes (P6):** ¿qué campos se conservan?
7. ~~Documentos del cliente en el repositorio~~ — Decidido: se quedan hasta el cierre del proyecto.
8. **Dónde se guarda la copia externa de las bases:** almacenamiento de objetos de Oracle (recomendado) u otra cuenta.
