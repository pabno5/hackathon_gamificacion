# Fase 1 — Informe de estado de la aplicación

**Uso interno del equipo.** · **Fecha:** 8 de diciembre de 2026 · **Código revisado:** rama `Union`, commit `6178cb8f`
**Plan de referencia:** `PLAN_DESPLIEGUE_VPS.md`
**Actualización del 8 de diciembre (noche):** se hizo el recorrido con Docker (sección 8) y se corrigieron los fallos encontrados: C1, A1, M3, M4 y dos nuevos (N1 y N2). Los cambios están en la copia de trabajo de `Union`, todavía sin commit.

---

## 1. Resumen

La aplicación está funcionalmente avanzada. La autenticación con Keycloak y la eliminación de la historia clínica ya están integradas, y las 43 pruebas del backend pasan. Para desplegarla en el VPS hay que resolver primero estos cuatro problemas:

1. ~~**Registrar un paciente nuevo desde Citas falla siempre** (error 400).~~ **Corregido** en el recorrido (sección 8).
2. **El esquema de la base no se puede instalar en PostgreSQL estándar**: depende de funciones de Supabase.
3. ~~**El panel de progreso no se actualiza en tiempo real**.~~ **Corregido**: consulta periódica a la API cada 30 segundos; Supabase se retiró del frontend.
4. **Keycloak no tiene configuradas las protecciones que prometen los documentos**: autenticación en dos pasos, política de contraseñas, bloqueo por intentos y contraseña inicial temporal.

### 1.1 Qué se revisó y qué falta

| Tarea del plan | Estado |
|---|---|
| 1.1 Levantar la aplicación en local con Keycloak y PostgreSQL | **Hecha** en el segundo equipo, con Keycloak en Docker y la base de desarrollo de Supabase (sección 8). El esquema portable se probó después en un PostgreSQL 17 limpio en Docker (tarea 2.1.2) |
| 1.2 Recorrido funcional por rol | **Hecha** (sección 8): 8 de 10 pruebas pasan tras las correcciones; 2 dependen de configuración (migración de gamificación y chatbot) |
| 1.3 Revisión de código de los 16 commits integrados | Hecha (sección 2) |
| 1.4 Matriz de brechas documentos frente a código | Hecha (sección 4) |
| 1.5 Inventario de dependencias de Supabase | Hecho (sección 3) |

Las secciones 2 a 4 salen de leer el código y de pruebas puntuales sin base de datos ni Keycloak. Lo que estaba marcado **por confirmar en el recorrido** se confirmó en la sección 8.

---

## 2. Hallazgos de la revisión de código

### 2.1 Críticos (impiden el uso o el despliegue)

| # | Hallazgo | Dónde | Propuesta |
|---|---|---|---|
| C1 | **Registrar paciente nuevo falla.** El formulario de Citas no tiene campos de fecha de nacimiento ni dirección, pero los envía como texto vacío. La API rechaza la fecha vacía (`Invalid ISO date`). Comprobado con el validador de la API | `frontend/src/components/portal/CitasFlow.tsx` (creación del paciente) y `backend/src/modules/pacientes/pacientes.schema.js` | **Corregido.** El formulario envía `null` y la API trata el texto vacío como "sin dato" (`shared/utils/zodHelpers.js`, también en empleados). 5 pruebas nuevas |
| C2 | **El esquema no se instala en PostgreSQL estándar.** Usa `auth.uid()` (en dos funciones y una política), que solo existe en Supabase, y activa la seguridad por fila en cinco tablas con 18 políticas pensadas para Supabase | `backend/config/schema.sql`, líneas 405 a 473 | **Corregido** (Fase 2, tarea 2.1.2): esquema portable, probado en PostgreSQL 17 limpio |

### 2.2 Altos

| # | Hallazgo | Dónde | Propuesta |
|---|---|---|---|
| A1 | **El panel de progreso no se actualiza solo.** El cliente de Supabase del frontend se conecta sin sesión, y las políticas de la tabla de progreso exigen un usuario de Supabase, así que no le llega ningún cambio. Confirmado en el recorrido | `frontend/src/pages/AdminDashboardPage.tsx` | **Corregido.** Consulta periódica a la API cada 30 segundos, solo con la pestaña visible. Se retiraron `supabaseClient.ts`, `@supabase/supabase-js` y las variables `VITE_SUPABASE_*` |
| A2 | **El formulario de registro pide datos que no guarda.** Exige EPS, especialidad, sede y nombre del contacto de emergencia, pero la API los descarta sin avisar | `CitasFlow.tsx` y `pacientes.schema.js` | Definir con el punto P6 qué datos se conservan; quitar del formulario lo que no se guarde, o guardarlo |
| A3 | **Keycloak sin protecciones.** El realm no configura autenticación en dos pasos, política de contraseñas ni bloqueo por intentos fallidos | `keycloak/realm-cardenas.json` | **Parcial** (8 dic): el realm de producción (`despliegue/keycloak/`) ya tiene política de contraseñas y bloqueo por intentos. Falta la autenticación en dos pasos |
| A4 | **Contraseña inicial definitiva.** El administrador crea al empleado con una contraseña que conoce y que no expira | `backend/src/infrastructure/keycloak.js` (`crearUsuario`, `temporary: false`) | **Resuelto** (9 dic): la contraseña inicial es temporal y el portal pide cambiarla en el primer ingreso |
| A5 | **Desactivar no deshabilita en Keycloak.** La API bloquea al empleado, pero su cuenta sigue habilitada en Keycloak | `backend/src/modules/empleados/empleados.service.js` | **Resuelto** (9 dic): se deshabilita y se rehabilita también en Keycloak, con cierre de sesiones |
| A6 | ~~Búsqueda de paciente ambigua~~ | — | **Descartado** por decisión del equipo (8 de diciembre): en Colombia un número de documento no se repite entre tipos (la TI y la CC de una persona comparten número). El documento es único por número, como ya validaba la API. Se corrigió el esquema (migración `2026-12-09_documento_unico_por_numero.sql`) |

### 2.3 Medios

| # | Hallazgo | Propuesta |
|---|---|---|
| M1 | El médico puede agendar citas a cualquier médico, no solo en su propia agenda | Decidir si se limita a su agenda (punto P7) |
| M2 | La verificación del token no comprueba el tipo, así que un token de identidad (ID token) se aceptaría como token de acceso | Exigir `typ: Bearer` en `verificarToken` |
| M3 | El registro del progreso de gamificación y la guía leen el token directo de `localStorage`, sin renovarlo; cerca del vencimiento, el registro de uso puede perderse sin aviso | **Corregido**: `progressTracker.ts` y `tourManager.ts` usan `getToken()` de `user.service` |
| M4 | Un empleado desactivado ve "no está vinculado como empleado" al intentar ingresar | **Corregido**: la API responde con los códigos `EMPLEADO_DESACTIVADO` y `EMPLEADO_NO_VINCULADO`, y el inicio de sesión muestra "Tu cuenta está desactivada…" |
| M5 | No existen Dockerfiles ni configuración de producción; solo el compose de Keycloak para desarrollo | **Resuelto** (8 dic): carpeta `despliegue/` |
| M6 | Dependencias del chatbot: `pandas 2.0.0` no tiene paquetes para Python 3.12; `faiss-cpu 1.7.4` debe verificarse en ARM; `python-multipart 0.0.9` tiene una vulnerabilidad conocida | **Resuelto** (8 dic): contenedor con Python 3.11 y dependencias actualizadas. En ARM64 (emulado en el equipo de desarrollo) todas las dependencias instalan con paquetes para aarch64, incluidos torch y faiss-cpu; falta terminar la imagen y probar que arranca (se repite el 9 de diciembre) |
| M7 | Falta el aviso legal del chatbot ("no reemplaza el criterio médico", BOT-06) | **Corregido** (9 dic): aparece en las dos ventanas del chatbot |
| M8 | Cuatro commits del 7 de diciembre no llegaron a la versión final (mensajes de sesión, búsqueda por tipo de documento, proveedor de pacientes, README) | Rehacer lo que se necesite (A6, M4, README) |

### 2.4 Bajos

- ~~El campo de archivo adjunto en citas no guarda nada.~~ **Oculto** (9 dic).
- La tabla `documentos` sigue en el esquema sin uso.
- ~~`backend/README.md` describe Firebase.~~ **Reescrito** (9 dic).
- ~~Dependencias del frontend con versión `*`: `clsx`, `motion`, `tailwind-merge`.~~ **Fijadas** (9 dic).
- Paquete del frontend de 1,2 MB e imágenes de la portada de 1,3 a 1,6 MB.

### 2.5 Lo que se revisó y está bien

- El nuevo flujo de agendamiento (`AgendarCita.tsx`) usa la disponibilidad real, refresca si el turno se ocupa (409) y detecta documentos duplicados antes de registrar.
- La sesión con Keycloak: renovación automática, cierre de sesión que invalida el token y verificación local de la firma.
- Las correcciones de seguridad de noviembre siguen presentes: candado contra doble reserva, sincronización segura con Google, manejo de errores, límites y fechas en hora de Colombia.

---

## 3. Inventario de dependencias de Supabase

| Área | Archivo | Qué depende de Supabase | Acción en la Fase 2 |
|---|---|---|---|
| Esquema | `backend/config/schema.sql` | `auth.uid()`, seguridad por fila y 18 políticas; comentarios | **Hecho** (C2) |
| Conexión | `backend/src/infrastructure/db.js`, `scripts/migrate.js`, `scripts/create-admin.js` | Variable `SUPABASE_DATABASE_URL` | **Hecho**: `DATABASE_URL`, aceptando la anterior |
| Panel de progreso | `frontend/src/pages/AdminDashboardPage.tsx`, `frontend/src/lib/supabaseClient.ts` | Supabase Realtime | **Hecho** (A1): consulta periódica; `supabaseClient.ts` y `@supabase/supabase-js` retirados |
| Variables | `backend/.env.example`, `frontend/.env.example` | `SUPABASE_*`, `VITE_SUPABASE_*` | **Hecho** en los dos `.env.example` |
| Textos | `server.js`, `package.json`, scripts SQL | Menciones a Supabase | Actualizar |

Ni el backend ni el frontend usan ya la librería de Supabase.

---

## 4. Matriz de brechas: documentos frente a código

**Cumple** · **Parcial** · **No** · **Obsoleto** (el requisito cambió con el despliegue en VPS)

### 4.1 Requerimientos y Alcance v2 — funcionales

| ID | Estado | Nota |
|---|---|---|
| LP-01, LP-02, LP-04 | Cumple | |
| LP-03 Chatbot 24/7 | Parcial | Funciona; falta desplegarlo |
| LP-05 Alto contraste y WCAG | Parcial | Hay alto contraste; falta la revisión WCAG |
| AU-01, AU-02, AU-04, AU-05 | Cumple | Con Keycloak |
| AU-03 Recuperar contraseña | Cumple | Keycloak envía el correo por Gmail (SMTP configurado en el entorno local el 8 de diciembre; falta repetirlo en el VPS) |
| AU-06 Completar perfil en el primer acceso | No | |
| AU-07 Autenticación en dos pasos | No | A3 |
| CIT-01 a CIT-06, CIT-08 a CIT-10 | Cumple | El registro de pacientes nuevos falla (C1) |
| CIT-07 Sincronización con Google | Parcial | Por diseño: no entran citas creadas en Google |
| CIT-09b Próxima disponibilidad por especialidad y sede | Cumple | Nueva pantalla de agendamiento |
| ADM-01 a ADM-09 | Cumple | |
| GAM-01 a GAM-07 | Cumple | El tiempo real del panel falla (A1) |
| GAM-08, GAM-09 | No | Punto P2 sin decidir |
| BOT-01 a BOT-05 | Cumple | |
| BOT-06 Aviso legal | Sí (9 dic) | M7 |
| BOT-07 Registro de conversaciones | No | |
| INT-01 a INT-04 Integración con el sistema de la clínica | No | Sin información del sistema |
| NOT-01 a NOT-06 Notificaciones | No | WhatsApp pospuesto; correo por decidir |

### 4.2 Requerimientos y Alcance v2 — no funcionales

| ID | Estado | Nota |
|---|---|---|
| NF-01 a NF-05 | Cumple | |
| NF-06 HTTPS | No | Llega con el despliegue (Caddy) |
| NF-07 Despliegue en el servidor de la clínica | Obsoleto | Ahora es el VPS del equipo |
| NF-08 Chatbot en servicio externo | Obsoleto | Ahora va en el mismo VPS |
| NF-09 Dominio propio | Obsoleto | Subdominio gratuito |
| NF-10 Acceso desde internet al servidor de la clínica | Obsoleto | |
| NF-11 Pruebas de usabilidad con el personal | No | |
| NF-12 Pruebas de carga | No | Fase 3 |
| NF-13 Auditoría de ciberseguridad | No | |
| NF-14 Habeas Data | Parcial | Faltan la autorización del paciente y la política de datos |
| NF-15 Carga menor a 3 s en 4G | Sin medir | Fase 3 |
| NF-16 Disponibilidad del 99% | Sin medir | Depende del VPS |
| NF-17 Copias de seguridad | No | Fase 2 (2.1.9) |
| NF-18 Manuales y capacitación | Parcial | Borradores del manual y de la descripción técnica; sin capacitación |
| NF-19 Keycloak | Parcial | En modo desarrollo y sin protecciones (A3) |
| NF-20 PostgreSQL | Parcial | El esquema no es portable (C2) |

### 4.3 Documento técnico v1

| Punto | Estado | Nota |
|---|---|---|
| D1 Plataforma en el servidor de la clínica | Obsoleto | VPS del equipo |
| D2 Keycloak | Cumple | |
| D3 PostgreSQL con bases separadas | No | Una sola base; el esquema depende de Supabase |
| D5 Contenedores | No | Sin Dockerfiles |
| D6 Proxy inverso con HTTPS | No | Se usará Caddy en lugar de Nginx |
| §4.1 Inicio de sesión con código de autorización y PKCE | No | Se usa *password grant*. Para evaluar (plan 2.3) |
| §4.1 Roles en el token de Keycloak | No | Los roles salen de la base de datos. Es válido; el documento debe reflejarlo |
| §4.2 MFA, política de contraseñas, bloqueo y caducidad de sesión | No | A3 |
| §4.3 El empleado define su contraseña por correo | No | El administrador la define (A4) |
| §4.3 Desactivar en Keycloak | No | A5 |
| §5.1 Un usuario de base por componente | No | Fase 2 |
| §5.2 Tabla `pacientes` con datos mínimos | No | Se usa `personas` con el formulario completo (A2) |
| §5.2 Tablas `notificaciones` e `integracion_registro` | No | Dependen de funciones pospuestas |
| §5.2 Eliminar `historias_clinicas` y `documentos` | Parcial | Historias: migración lista. `documentos`: sigue |
| §11 Copias, monitoreo, actualizaciones y registros | No | Fases 2 y 3 |

---

## 5. Lista priorizada para la Fase 2

Actualiza la sección 2 de `PLAN_DESPLIEGUE_VPS.md`.

| Prioridad | Trabajo | Hallazgos |
|---|---|---|
| ~~1~~ | ~~Corregir el registro de pacientes~~ **Hecho** en el recorrido | C1 |
| ~~2~~ | ~~Esquema portable (con columnas `TIMESTAMPTZ`), variable `DATABASE_URL` y migraciones incorporadas~~ **Hecho** en la Fase 2 | C2, N1, sección 3 |
| ~~3~~ | ~~Panel de progreso con consulta periódica; retirar Supabase del frontend~~ **Hecho** en el recorrido | A1 |
| 4 | Endurecer Keycloak: MFA para administradores, política de contraseñas, bloqueo por intentos, contraseña inicial temporal, deshabilitar al desactivar, validar el tipo de token | A3, A4, A5, M2 |
| ~~5~~ | ~~Búsqueda de pacientes por tipo y número~~ Descartado: el documento es único por número | A6 |
| 6 | Contenedores y configuración de producción (incluido el chatbot en ARM) | M5, M6 |
| 7 | Copias de seguridad | NF-17 |
| 8 | Aviso legal del chatbot (el mensaje de cuenta desactivada y el token renovado ya se hicieron) | M7 |
| 9 | Limpieza: campo de archivo, tabla `documentos`, README, dependencias sin versión | 2.4 |
| Decisión | Datos de pacientes (P6), agenda del médico (P7), recordatorios por correo, días de atención | A2, M1, N3 |

---

## 6. Decisiones que siguen abiertas

1. ~~**Datos de pacientes (P6):** qué campos se conservan. Afecta a A2 (C1 ya está corregido).~~ El equipo aplicó la opción mínima el 9 de diciembre; falta que la clínica la confirme.
2. **Agenda del médico (P7):** si el médico agenda solo en su agenda o en la de cualquier médico.
3. ~~**Correo saliente**~~ — Decidido: Gmail con contraseña de aplicación de la cuenta de Google nueva del proyecto. Configurado en el entorno local.
4. **Recordatorios por correo:** en esta etapa o después.
5. **Dónde se guarda la copia externa** de las bases.
6. **Días de atención (N3):** la agenda ofrece turnos los sábados y domingos. ¿La clínica atiende esos días?

---

## 7. Guía para la parte con Docker (otro equipo)

Objetivo: completar las tareas 1.1 y 1.2 del plan. Se usa la base de desarrollo actual de Supabase, que sigue activa, para no depender todavía de la corrección del esquema (C2).

### 7.1 Preparación

1. Instalar Docker Desktop y Node.js 22.
2. Clonar el repositorio y cambiar a la rama `Union` (commit `6178cb8f` o posterior).
3. Copiar `backend/.env` desde este equipo por un canal privado, nunca por el repositorio ni por chat.
4. Levantar Keycloak desde la raíz del repositorio. Antes, definir la variable `KC_ADMIN_PASSWORD` con una contraseña propia:

   ```bash
   docker compose -f keycloak/docker-compose.yml up -d
   ```

5. Entrar a `http://localhost:8080/admin`, abrir el realm **Cardenas**, cliente **cardenas-admin**, pestaña **Credentials**, y **regenerar el secreto**.
6. Agregar a `backend/.env`:

   ```env
   KEYCLOAK_URL=http://localhost:8080
   KEYCLOAK_REALM=Cardenas
   KEYCLOAK_CLIENT_ID=cardenas-app
   KEYCLOAK_ADMIN_CLIENT_ID=cardenas-admin
   KEYCLOAK_ADMIN_CLIENT_SECRET=<el secreto del paso 5>
   ```

7. Instalar dependencias y crear un administrador nuevo en Keycloak. El administrador anterior estaba vinculado a Supabase Auth y no sirve; usar un correo y un documento que no existan en la base:

   ```bash
   cd backend && npm ci
   node scripts/create-admin.js <correo> <contraseña> <nombres> <apellidos> <documento>
   ```

8. Iniciar la API (`npm start` en `backend/`) y el frontend (`npm ci` y `npm run dev` en `frontend/`).

### 7.2 Recorrido y qué confirmar

Hacer el recorrido por rol con los checklists de `Documentos/Pruebas_Manuales/`. Crear desde **Administración** un empleado de cada rol, un médico con especialidad y sede, y la jornada en **Turnos**.

Confirmar en particular estos puntos y anotar el resultado (funciona o falla, con captura del error):

| # | Prueba | Resultado esperado según la revisión |
|---|---|---|
| 1 | Ingresar y cerrar sesión con cada rol | Funciona |
| 2 | Citas → Registrar usuario → guardar un paciente nuevo | **Falla con error 400** (C1) |
| 3 | Citas → Usuario antiguo → buscar por cédula → agendar con la nueva pantalla | Funciona |
| 4 | El médico agenda, cambia y cancela una cita | Funciona; puede agendar a otros médicos (M1) |
| 5 | Cancelar una cita con y sin motivo | Sin motivo se rechaza |
| 6 | Recuperar contraseña | El correo no llega: no hay SMTP configurado |
| 7 | Dashboard: el avance de un empleado cambia mientras está abierto | **No se actualiza solo** (A1) |
| 8 | Desactivar a un empleado y que intente ingresar | Se rechaza, con el mensaje "no está vinculado" (M4) |
| 9 | Porcentaje de avance del médico | Puede contar funciones de historia clínica si no se aplicó la migración de gamificación |
| 10 | Subir y eliminar un PDF del chatbot (requiere el chatbot corriendo) | Funciona |

Enviar los resultados para cerrar la Fase 1 y ajustar la lista de la Fase 2.

---

## 8. Resultados del recorrido con Docker (8 de diciembre)

**Entorno:** segundo equipo (Windows, Docker Desktop 29.4, Node 24). Keycloak 26.0.7 en Docker con el realm `Cardenas` importado y un secreto nuevo para `cardenas-admin`. API y frontend en local. Base de desarrollo de Supabase (PostgreSQL 17.6). Google Calendar desactivado. El chatbot no corrió: falta Python en el equipo.

**Datos de prueba (sintéticos):** un administrador, una recepcionista y un médico nuevos, con correos `@cardenas.test` y documentos `90000000xx`. El médico tiene licencia `LIC-PRUEBA-0001`, especialidad Oftalmología y Sede Principal. También hay pacientes de prueba con documentos `91…` y `9200000101`. Las contraseñas están en `backend/credentials/usuarios-prueba.env`, que git ignora y solo existe en ese equipo.

**Cómo se probó:** la API se recorrió con un guion por rol. Las pruebas que dependen de la pantalla (2, 3, 7 y 8) se repitieron en el navegador.

### 8.1 Resultado por prueba

| # | Prueba | Esperado | Resultado |
|---|---|---|---|
| 1 | Ingresar y cerrar sesión con cada rol | Funciona | ✅ Pasa con los tres roles. Al cerrar sesión, el token de renovación queda invalidado (401) |
| 2 | Registrar paciente nuevo desde Citas | Falla con 400 (C1) | ❌ Falló con 400, como se esperaba → **corregido** → ✅ pasa en la pantalla (201) y continúa al agendamiento |
| 3 | Usuario antiguo → buscar por cédula → agendar | Funciona | ✅ Pasa. Usa la disponibilidad real, rechaza el turno ocupado con 409 y pide motivo y canal |
| 4 | El médico agenda, cambia y cancela | Funciona; puede agendar a otros médicos (M1) | ✅ Pasa. Confirmado M1: el médico agendó en la agenda de otro médico (201) |
| 5 | Cancelar con y sin motivo | Sin motivo se rechaza | ✅ Pasa: rechaza la cancelación sin motivo, tanto por `/cancelar` como por `PUT`, y acepta la que trae motivo |
| 6 | Recuperar contraseña | No llega el correo (sin SMTP) | ⚠️ Como se esperaba: la API responde 200 (no revela si el correo existe), pero Keycloak registra "No sender address configured" → **se configuró el SMTP** con Gmail (contraseña de aplicación de la cuenta nueva del proyecto) → ✅ pasa: la API responde 200, el correo llega y el enlace abre la página de Keycloak, cambia la contraseña y regresa al inicio de sesión del portal |
| 7 | El panel se actualiza solo | No se actualiza (A1) | ❌ Confirmado: siguió en 38% con 63% en la base → **corregido** → ✅ pasa de 63% a 75% sin recargar |
| 8 | Empleado desactivado intenta ingresar | Se rechaza con "no está vinculado" (M4) | ✅ Se rechaza (403), y el token que ya tenía también deja de servir. El mensaje equivocado → **corregido** → "Tu cuenta está desactivada…" |
| 9 | Porcentaje del médico | Puede contar funciones de historia clínica | ⚠️ Confirmado: el médico tiene 7 funciones activas en lugar de 2, porque **la base de desarrollo no tiene aplicada ninguna de las 3 migraciones del 7 de diciembre**. **Pendiente:** aplicar `2026-12-07_gamificacion_sin_historias.sql` (requiere la aprobación del equipo, porque borra filas de progreso) |
| 10 | Subir y eliminar un PDF del chatbot | Funciona | ✅ Pasa (8 dic) con el contenedor del chatbot de la Fase 2: subir, listar y borrar. Antes no se pudo probar porque el chatbot no estaba corriendo |

También se comprobó que la guía de inducción arranca sola en el primer ingreso y no se puede saltar (GAM-01), con 7 pasos para recepción.

### 8.2 Hallazgos nuevos

| # | Hallazgo | Estado |
|---|---|---|
| N1 | **Todas las fechas y horas salían corridas 5 horas hacia el futuro**: "última actividad" del panel, auditoría, `created_at`… Las columnas son `TIMESTAMP` sin zona y guardan la hora UTC, pero `pg` las leía en la zona del servidor (Bogotá) | **Corregido** en `backend/src/infrastructure/db.js`: se leen como UTC, con su prueba. Requisito: la base debe usar `TimeZone=UTC`. En el esquema portable conviene pasar a `TIMESTAMPTZ` (tarea 2.1.2) |
| N2 | La barra de progreso del encabezado mostraba porcentajes como **200%** mientras cargaba: el modo local contaba clics de sesiones anteriores | **Corregido** en `frontend/src/lib/progressTracker.ts` (solo cuenta botones registrados y tope de 100%) |
| N3 | La agenda ofrece turnos los **sábados y domingos**: la configuración tiene jornada, pero no días de atención | Abierto. Decisión del equipo (sección 6) |
| N4 | La base de desarrollo **no tiene aplicadas las migraciones del 7 de diciembre**: sigue la tabla `historias_clinicas` y la auditoría no acepta `SELECT` | Abierto solo en la base de desarrollo. El esquema portable ya las incluye: en una base nueva la prueba 9 da 2 funciones para el médico |
| A2 | Confirmado en la pantalla: sede, EPS y especialidad del registro son **listas fijas inventadas** ("Sede Norte", "Sede Sur"…) que no vienen de la base y no se guardan | **Resuelto (9 dic):** con la opción mínima de P6, el formulario pide solo documento, nombres, apellidos, teléfono y correo opcional; se quitaron contacto de emergencia, sede, EPS, especialidad y el botón ADRES |

### 8.3 Archivos modificados

- **Backend:**
  - `shared/utils/zodHelpers.js` (nuevo), `modules/pacientes/pacientes.schema.js` (+ `pacientes.schema.test.js`, nuevo) y `modules/empleados/empleados.schema.js`: corrección de C1.
  - `infrastructure/db.js` (+ prueba en `db.test.js`): corrección de N1.
  - `shared/errors/AppError.js`, `shared/middleware/auth.middleware.js` y `modules/auth/auth.service.js`: corrección de M4.
  - **Pruebas:** 49 de 49 pasan.
- **Frontend:**
  - `components/portal/CitasFlow.tsx`: corrección de C1.
  - `pages/AdminDashboardPage.tsx`: corrección de A1. Se borraron `lib/supabaseClient.ts` y la dependencia `@supabase/supabase-js`, y `.env.example` quedó sin `VITE_SUPABASE_*`.
  - `lib/progressTracker.ts` y `lib/tourManager.ts`: correcciones de N2 y M3.
  - `service/user.service.js` y `components/auth/LoginForm.tsx`: corrección de M4.
  - **Compilación:** `vite build` sin errores.

### 8.4 Qué falta para cerrar la Fase 1

1. **Migración de gamificación (prueba 9):** aplicarla en la base de desarrollo, si el equipo lo aprueba, o esperar al esquema portable.
2. ~~**Chatbot (prueba 10):** probarlo con su contenedor en la Fase 2~~ **Hecho** (8 dic): pasa con el contenedor. Para que el chatbot responda en producción falta la llave real de Groq (`GROQ_API_KEY`).
