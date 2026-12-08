# Fase 1 — Informe de estado de la aplicación

**Uso interno del equipo.** · **Fecha:** 8 de diciembre de 2026 · **Código revisado:** rama `Union`, commit `6178cb8f`
**Plan de referencia:** `PLAN_DESPLIEGUE_VPS.md`

---

## 1. Resumen

La aplicación está funcionalmente avanzada. La autenticación con Keycloak y la eliminación de la historia clínica ya están integradas, y las 43 pruebas del backend pasan. Para desplegarla en el VPS hay que resolver primero estos cuatro problemas:

1. **Registrar un paciente nuevo desde Citas falla siempre** (error 400). Es un error que ya existía en `Union` antes de la integración.
2. **El esquema de la base no se puede instalar en PostgreSQL estándar**: depende de funciones de Supabase.
3. **El panel de progreso no se actualiza en tiempo real**: la suscripción de Supabase no recibe datos con la autenticación actual.
4. **Keycloak no tiene configuradas las protecciones que prometen los documentos**: autenticación en dos pasos, política de contraseñas, bloqueo por intentos y contraseña inicial temporal.

### 1.1 Qué se revisó y qué falta

| Tarea del plan | Estado |
|---|---|
| 1.1 Levantar la aplicación en local con Keycloak y PostgreSQL | **Pendiente.** Docker no funciona en este equipo; se hará en otro (sección 7) |
| 1.2 Recorrido funcional por rol | **Pendiente**, depende de 1.1 |
| 1.3 Revisión de código de los 16 commits integrados | Hecha (sección 2) |
| 1.4 Matriz de brechas documentos frente a código | Hecha (sección 4) |
| 1.5 Inventario de dependencias de Supabase | Hecho (sección 3) |

Lo que se afirma en este informe sale de leer el código y de pruebas puntuales sin base de datos ni Keycloak. Lo que necesita la aplicación corriendo queda marcado como **por confirmar en el recorrido**.

---

## 2. Hallazgos de la revisión de código

### 2.1 Críticos (impiden el uso o el despliegue)

| # | Hallazgo | Dónde | Propuesta |
|---|---|---|---|
| C1 | **Registrar paciente nuevo falla.** El formulario de Citas no tiene campos de fecha de nacimiento ni dirección, pero los envía como texto vacío. La API rechaza la fecha vacía (`Invalid ISO date`). Comprobado con el validador de la API | `frontend/src/components/portal/CitasFlow.tsx` (creación del paciente) y `backend/src/modules/pacientes/pacientes.schema.js` | Enviar `null` en los campos vacíos y hacer que la API trate el texto vacío como "sin dato" |
| C2 | **El esquema no se instala en PostgreSQL estándar.** Usa `auth.uid()` (en dos funciones y una política), que solo existe en Supabase, y activa la seguridad por fila en cinco tablas con 18 políticas pensadas para Supabase | `backend/config/schema.sql`, líneas 405 a 473 | Retirar la seguridad por fila y las funciones auxiliares: la API ya controla los permisos en cada ruta |

### 2.2 Altos

| # | Hallazgo | Dónde | Propuesta |
|---|---|---|---|
| A1 | **El panel de progreso no se actualiza solo.** El cliente de Supabase del frontend se conecta sin sesión, y las políticas de la tabla de progreso exigen un usuario de Supabase, así que no le llega ningún cambio. Por confirmar en el recorrido | `frontend/src/pages/AdminDashboardPage.tsx` | Consulta periódica a la API (cada 30 a 60 segundos) y retirar Supabase del frontend |
| A2 | **El formulario de registro pide datos que no guarda.** Exige EPS, especialidad, sede y nombre del contacto de emergencia, pero la API los descarta sin avisar | `CitasFlow.tsx` y `pacientes.schema.js` | Definir con el punto P6 qué datos se conservan; quitar del formulario lo que no se guarde, o guardarlo |
| A3 | **Keycloak sin protecciones.** El realm no configura autenticación en dos pasos, política de contraseñas ni bloqueo por intentos fallidos | `keycloak/realm-cardenas.json` | Configurarlas en el realm (Documento técnico §4.2, AU-07) |
| A4 | **Contraseña inicial definitiva.** El administrador crea al empleado con una contraseña que conoce y que no expira | `backend/src/infrastructure/keycloak.js` (`crearUsuario`, `temporary: false`) | Marcarla como temporal para que Keycloak obligue a cambiarla en el primer ingreso |
| A5 | **Desactivar no deshabilita en Keycloak.** La API bloquea al empleado, pero su cuenta sigue habilitada en Keycloak | `backend/src/modules/empleados/empleados.service.js` | Deshabilitar y rehabilitar también en Keycloak |
| A6 | **Búsqueda de paciente ambigua.** El documento es único por tipo y número, pero la búsqueda usa solo el número y devuelve el primero que encuentra | `pacientes.repository.js` (`findByDocumento`) y la ruta `/documento/:numero_documento` | Buscar por tipo y número |

### 2.3 Medios

| # | Hallazgo | Propuesta |
|---|---|---|
| M1 | El médico puede agendar citas a cualquier médico, no solo en su propia agenda | Decidir si se limita a su agenda (punto P7) |
| M2 | La verificación del token no comprueba el tipo, así que un token de identidad (ID token) se aceptaría como token de acceso | Exigir `typ: Bearer` en `verificarToken` |
| M3 | El registro del progreso de gamificación y la guía leen el token directo de `localStorage`, sin renovarlo; cerca del vencimiento, el registro de uso puede perderse sin aviso | Usar `getToken()` de `user.service` |
| M4 | Un empleado desactivado ve "no está vinculado como empleado" al intentar ingresar | Mensaje propio para cuenta desactivada |
| M5 | No existen Dockerfiles ni configuración de producción; solo el compose de Keycloak para desarrollo | Fase 2 (tarea 2.1.5) |
| M6 | Dependencias del chatbot: `pandas 2.0.0` no tiene paquetes para Python 3.12; `faiss-cpu 1.7.4` debe verificarse en ARM; `python-multipart 0.0.9` tiene una vulnerabilidad conocida | Contenedor con Python 3.11 y actualizar dependencias, probando en ARM |
| M7 | Falta el aviso legal del chatbot ("no reemplaza el criterio médico", BOT-06) | Agregarlo en las dos ventanas del chatbot |
| M8 | Cuatro commits del 7 de diciembre no llegaron a la versión final (mensajes de sesión, búsqueda por tipo de documento, proveedor de pacientes, README) | Rehacer lo que se necesite (A6, M4, README) |

### 2.4 Bajos

- El campo de archivo adjunto en citas no guarda nada.
- La tabla `documentos` sigue en el esquema sin uso.
- `backend/README.md` describe Firebase.
- Dependencias del frontend con versión `*`: `clsx`, `motion`, `tailwind-merge`.
- Paquete del frontend de 1,2 MB e imágenes de la portada de 1,3 a 1,6 MB.

### 2.5 Lo que se revisó y está bien

- El nuevo flujo de agendamiento (`AgendarCita.tsx`) usa la disponibilidad real, refresca si el turno se ocupa (409) y detecta documentos duplicados antes de registrar.
- La sesión con Keycloak: renovación automática, cierre de sesión que invalida el token y verificación local de la firma.
- Las correcciones de seguridad de noviembre siguen presentes: candado contra doble reserva, sincronización segura con Google, manejo de errores, límites y fechas en hora de Colombia.

---

## 3. Inventario de dependencias de Supabase

| Área | Archivo | Qué depende de Supabase | Acción en la Fase 2 |
|---|---|---|---|
| Esquema | `backend/config/schema.sql` | `auth.uid()`, seguridad por fila y 18 políticas; comentarios | Retirar (C2) |
| Conexión | `backend/src/infrastructure/db.js`, `scripts/migrate.js`, `scripts/create-admin.js` | Variable `SUPABASE_DATABASE_URL` | Renombrar a `DATABASE_URL`, aceptando la anterior |
| Panel de progreso | `frontend/src/pages/AdminDashboardPage.tsx`, `frontend/src/lib/supabaseClient.ts` | Supabase Realtime | Consulta periódica y retirar `@supabase/supabase-js` (A1) |
| Variables | `backend/.env.example`, `frontend/.env.example` | `SUPABASE_*`, `VITE_SUPABASE_*` | Actualizar |
| Textos | `server.js`, `package.json`, scripts SQL | Menciones a Supabase | Actualizar |

El backend ya no usa la librería de Supabase.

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
| AU-03 Recuperar contraseña | Parcial | Funciona con Keycloak; falta configurar el correo saliente (SMTP) |
| AU-06 Completar perfil en el primer acceso | No | |
| AU-07 Autenticación en dos pasos | No | A3 |
| CIT-01 a CIT-06, CIT-08 a CIT-10 | Cumple | El registro de pacientes nuevos falla (C1) |
| CIT-07 Sincronización con Google | Parcial | Por diseño: no entran citas creadas en Google |
| CIT-09b Próxima disponibilidad por especialidad y sede | Cumple | Nueva pantalla de agendamiento |
| ADM-01 a ADM-09 | Cumple | |
| GAM-01 a GAM-07 | Cumple | El tiempo real del panel falla (A1) |
| GAM-08, GAM-09 | No | Punto P2 sin decidir |
| BOT-01 a BOT-05 | Cumple | |
| BOT-06 Aviso legal | No | M7 |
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
| 1 | Corregir el registro de pacientes | C1 |
| 2 | Esquema portable, variable `DATABASE_URL` y migraciones incorporadas | C2, sección 3 |
| 3 | Panel de progreso con consulta periódica; retirar Supabase del frontend | A1 |
| 4 | Endurecer Keycloak: MFA para administradores, política de contraseñas, bloqueo por intentos, contraseña inicial temporal, deshabilitar al desactivar, validar el tipo de token | A3, A4, A5, M2 |
| 5 | Búsqueda de pacientes por tipo y número | A6 |
| 6 | Contenedores y configuración de producción (incluido el chatbot en ARM) | M5, M6 |
| 7 | Copias de seguridad | NF-17 |
| 8 | Aviso legal del chatbot, mensaje de cuenta desactivada, token renovado en gamificación | M7, M4, M3 |
| 9 | Limpieza: campo de archivo, tabla `documentos`, README, dependencias sin versión | 2.4 |
| Decisión | Datos de pacientes (P6), agenda del médico (P7), recordatorios por correo, correo saliente | A2, M1 |

---

## 6. Decisiones que siguen abiertas

1. **Datos de pacientes (P6):** qué campos se conservan. Afecta a C1 y A2.
2. **Agenda del médico (P7):** si el médico agenda solo en su agenda o en la de cualquier médico.
3. **Correo saliente** para la recuperación de contraseña.
4. **Recordatorios por correo:** en esta etapa o después.
5. **Dónde se guarda la copia externa** de las bases.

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
