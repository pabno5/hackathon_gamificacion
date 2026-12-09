# Contexto de trabajo — Traspaso entre sesiones de Claude Code

**Uso interno del equipo.** Por decisión del equipo (8 de diciembre de 2026), este archivo y los demás documentos internos están en el repositorio, que es público.
**Actualizado:** 8 de diciembre de 2026
**Para Claude en otro equipo:** lee este archivo completo antes de empezar. Después lee `PLAN_DESPLIEGUE_VPS.md` y `FASE1_INFORME_ESTADO.md`. Continúa en la sección 9.

---

## 1. El proyecto

- **Qué es:** plataforma web para **Cárdenas Visión**, clínica de oftalmología y optometría en Tunja. Tiene página pública con chatbot, portal del personal con agendamiento de citas y gamificación de inducción, y administración.
- **Quién:** grupo **Boyacoding UX** (UPTC), 3 ingenieros de sistemas y 3 diseñadores de interacción. El proyecto se financia con el premio de una hackatón (unos COP 5 millones), con 6 meses pactados.
- **Roles de la aplicación:** recepcionista, médico y administrador.
- **Repositorio:** `github.com/pabno5/hackathon_gamificacion`. **Es público.** La rama de trabajo es **`Union`**; `main` está desactualizada.
- **Estado del código:** `Union` en el commit **`6178cb8f`** (8 de diciembre de 2026), sincronizada con GitHub.

### 1.1 Tecnologías actuales

| Parte | Tecnología |
|---|---|
| Backend | Node.js 22 + Express 5, modular en `backend/src/` (repositorio → servicio → controlador → router) |
| Autenticación | **Keycloak** (realm `Cardenas`, clientes `cardenas-app` y `cardenas-admin`). Inicio de sesión con *password grant* a través del backend |
| Base de datos | PostgreSQL. Hoy apunta a un proyecto de **Supabase de desarrollo** (variable `SUPABASE_DATABASE_URL`). Se migrará a PostgreSQL propio en el VPS |
| Frontend | React 18 + TypeScript + Vite 6 + Tailwind 4 |
| Chatbot | Python + FastAPI, búsqueda con sentence-transformers y FAISS, respuestas con **Groq** (`llama-3.3-70b-versatile`) |
| Calendario | Google Calendar, un calendario por sede, con cuenta de servicio |

---

## 2. Historia reciente

| Fecha | Qué pasó |
|---|---|
| 16 nov | Revisión completa de seguridad y errores. Commits `ab8add8a` y `65cef2d9`. Se dejaron de versionar `backend/.env` y las credenciales de Google |
| 16–23 nov | Documentos para el cliente: Requerimientos v1 y v2, Documento técnico v1 |
| 7 dic | Oscar (OscarCardozoDev) trabajó en la rama `quitar-historia-clinica`: Keycloak, eliminación de la historia clínica, el médico agenda citas y una nueva pantalla de agendamiento |
| 8 dic | Esa rama se integró en `Union` por fast-forward. Pruebas: 43 de 43 en el backend; el frontend compila |
| 8 dic | **Cambio de despliegue:** por incumplimientos del cliente, se desplegará en un VPS del equipo, no en el servidor de la clínica. Se escribió el plan de 4 fases y se hizo parte de la Fase 1 |
| 8 dic (noche) | En el segundo equipo: Keycloak en Docker y recorrido de las 10 pruebas (`FASE1_INFORME_ESTADO.md` §8). Se corrigieron C1, A1, M3, M4 y dos fallos nuevos (N1, horas corridas 5 h; N2, barra de progreso en 200%). Backend: 49 de 49 pruebas; el frontend compila. **Cambios sin commit** en la copia de trabajo de `Union` de ese equipo. El equipo creó la cuenta de Oracle y una cuenta de Google nueva para el proyecto |

**Ramas viejas:** `auth-registro`, `calendario`, `firebaseConfig`, `frontend`, `citas` y `keycloak-auth` son anteriores y ya están superadas. **No mezclarlas.**

---

## 3. Decisiones vigentes

| Tema | Decisión |
|---|---|
| Despliegue | VPS en línea controlado por el equipo: **Oracle Cloud Always Free (ARM)**, hoy 2 núcleos y 12 GB. Cuenta creada el 8 de diciembre |
| Base de datos | **PostgreSQL dentro del VPS**: una instancia con dos bases, `cardenas_app` y `keycloak`, con un usuario por base. **Se deja de usar Supabase** |
| Autenticación | Keycloak en el VPS, en modo producción |
| Proxy y HTTPS | **Caddy**, con certificado automático |
| Dirección web | **Subdominio gratuito** (DuckDNS o similar) |
| Chatbot | Sigue en la página pública, **en el mismo VPS** con límite de 2 GB de RAM (el modelo corre en Groq). Si no cabe, el equipo pagaría un servidor de IA aparte |
| WhatsApp | **Pospuesto** |
| Copias de seguridad | Obligatorias: volcado diario de las dos bases y copia fuera del VPS |
| Carpeta `Documentos/` | Contiene documentos del cliente y está en el repositorio público. **Se deja así** hasta el cierre: el equipo hará una copia completa y borrará todo antes de entregar. **No volver a proponer retirarla** |
| Historia clínica | Eliminada. La clínica la gestiona en su propio sistema |
| Documento de identidad | **Único por número**, sin importar el tipo: en Colombia la TI y la CC de una persona comparten número (8 dic). No validar por tipo y número |

### 3.1 Costos de operación estimados

Servidor, base de datos y copias en Oracle: COP 0. Lo único que se paga es el consumo de Groq del chatbot: unos USD 3 a 26 al mes (COP 12.000 a 104.000) para 3.000 a 30.000 consultas. Si después se paga Oracle con la misma máquina, sigue en USD 0 dentro del uso gratuito; con 4 núcleos y 24 GB serían unos USD 27 al mes. La tasa usada es de COP 4.000 por dólar.

---

## 4. Seguridad: lo que hay que saber

- El repositorio es público y **el historial contiene el antiguo `backend/.env`** (llaves de Supabase, contraseña de la base y contraseña del administrador) y **la llave de la cuenta de servicio de Google**. Ninguna se ha rotado.
  - **Google:** el equipo debe crear una llave nueva y borrar la vieja. La cuenta de servicio vive en el proyecto `central-web-476615-n4` de Oscar.
  - **Supabase:** se pausa o se borra el proyecto viejo cuando el despliegue en Oracle funcione.
- `keycloak/realm-cardenas.json` trae el secreto de ejemplo `cambia-este-secreto` para `cardenas-admin`. Hay que regenerarlo en cada instalación.
- **Convenciones:** no pegar llaves ni contraseñas en el chat ni en el repositorio. Las credenciales de prueba se guardan en archivos ignorados por git (`backend/.env`, `backend/credentials/`).

---

## 5. Documentos

Todos están en `DocumentosProyecto/`, versionados en la rama `Union`. El **`.md` es la fuente**; el `.docx` se genera desde él (sección 8).

### 5.1 Para el cliente

| Documento | Estado |
|---|---|
| `REQUERIMIENTOS_Y_ALCANCE.md` / `.docx` | v1. Superado por la v2 |
| `REQUERIMIENTOS_Y_ALCANCE_v2.md` / `.docx` | Requerimientos para validar con la clínica, con bloque de firma. **Desactualizado por el cambio a VPS** (NF-07 a NF-10 y costos) |
| `DOCUMENTO_TECNICO_v1.md` / `.docx` | Arquitectura, Keycloak, base de datos, despliegue, límites, responsabilidades y firma. **Desactualizado**: dice "servidor de la clínica" |
| `MANUAL_DE_USUARIO.md` / `.docx` | v2: describe `Union` en `6178cb8f`. Detalle pendiente: la sección 6.1 no menciona que al agendar se elige sede, especialidad, motivo y canal |
| `DESCRIPCION_TECNICA_SOFTWARE.md` / `.docx` | v2: describe `Union` en `6178cb8f`, con riesgos y el estado de la migración |

### 5.2 Internos

| Documento | Contenido |
|---|---|
| `PLAN_DESPLIEGUE_VPS.md` | **Plan de trabajo vigente:** decisiones, arquitectura objetivo, 4 fases, costos y pendientes |
| `FASE1_INFORME_ESTADO.md` | Revisión de código, inventario de Supabase, matriz de brechas, prioridades para la Fase 2 y **guía de Docker (sección 7)** |
| `REVISION_2026-11-16.md` | Revisión de seguridad de noviembre: qué se corrigió y qué credenciales rotar |
| `CONTEXTO_SESION.md` | Este archivo |

### 5.3 Estilo de los documentos para el cliente

- En español, claros y directos.
- Los documentos para validar no muestran el estado de avance: el cliente solo valida requerimientos.
- El agente de voz va como "se preparará, pero no se entregará".
- Algo que no se sabe se marca como "por definir" o "por especificar", sin inventar.
- No mencionar en los documentos la estrategia comercial del equipo (soporte, continuidad).

---

## 6. Hallazgos principales de la Fase 1

Detalle completo en `FASE1_INFORME_ESTADO.md`.

| # | Hallazgo |
|---|---|
| C1 | ~~Registrar un paciente nuevo desde Citas falla siempre (400)~~ **Corregido** el 8 dic (sin commit) |
| C2 | ~~El esquema no se instala en PostgreSQL estándar~~ **Corregido** en la Fase 2: `schema.sql` portable, probado en PostgreSQL 17 limpio |
| A1 | ~~El panel de progreso no se actualiza en tiempo real~~ **Corregido**: consulta periódica cada 30 s; Supabase retirado del frontend |
| N1 | ~~Fechas y horas corridas 5 horas (TIMESTAMP sin zona leído como hora local)~~ **Corregido** en `db.js`; el esquema portable ya usa `TIMESTAMPTZ` |
| N4 | La base de desarrollo no tiene aplicadas las 3 migraciones del 7 de diciembre (el esquema portable sí las incluye) |
| A2 | El formulario de registro pide EPS, especialidad, sede y contacto de emergencia, pero no los guarda |
| A3 | Keycloak sin MFA. **Parcial**: el realm de producción ya tiene política de contraseñas y bloqueo por intentos (8 dic) |
| A4 | ~~La contraseña inicial no es temporal~~ **Resuelto** (9 dic): se cambia en el primer ingreso |
| A5 | ~~Desactivar no deshabilita en Keycloak~~ **Resuelto** (9 dic) |
| A6 | ~~Búsqueda ambigua por número~~ **Descartado**: el documento es único por número (decisión del 8 dic); se corrigió el esquema |

---

## 7. Pendiente de decidir por el equipo

0. Rotar las credenciales expuestas (sección 4) es urgente: ahora los documentos internos también son públicos.
1. Datos de pacientes que se guardan (punto P6 de Requerimientos v2). Afecta a A2.
2. Si el médico agenda solo en su agenda o en la de cualquier médico (P7). Confirmado en el recorrido que hoy puede agendar en cualquiera.
3. ~~Correo saliente~~ — Decidido: Gmail con contraseña de aplicación de la cuenta nueva. Configurado en el Keycloak local del segundo equipo; la contraseña de aplicación la guarda el equipo (no está en el repositorio).
4. Recordatorios de citas por correo: en esta etapa o después.
5. Dónde guardar la copia externa de las bases (se recomienda el almacenamiento de objetos de Oracle, 20 GB gratis).
6. Si se aplica la migración de gamificación en la base de desarrollo (borra filas de progreso de las funciones de historia clínica) o se espera al esquema portable.
7. Días de atención: la agenda ofrece turnos sábados y domingos (N3).

---

## 8. Cómo generar los Word

El conversor de Markdown a Word está en `DocumentosProyecto/herramientas/md2docx.js`. Usa la librería `docx` de npm. Para usarlo, cópienlo a una carpeta temporal fuera del repositorio:

```bash
npm init -y
npm install docx
node md2docx.js ruta/al/DOCUMENTO.md ruta/al/DOCUMENTO.docx
```

Genera hoja A4, títulos con estilo, tablas con encabezado de color y el pie "Boyacoding UX · Cárdenas Visión · Confidencial".

---

## 9. Siguiente paso

**Estado al 8 de diciembre (noche):** el recorrido con Docker ya se hizo en el segundo equipo; los resultados están en la **sección 8 de `FASE1_INFORME_ESTADO.md`**. Faltan tres pruebas que dependen de configuración (correo, migración de gamificación y chatbot) y subir a `Union` las correcciones, que siguen sin commit. Después: **Fase 2** de `PLAN_DESPLIEGUE_VPS.md`, empezando por el esquema portable (2.1.2).

**Fase 2 en curso:** las correcciones de la Fase 1 ya están en `Union` (commits `48421b42` y `745d7d1f`). El esquema portable, el control de migraciones y `DATABASE_URL` están hechos y probados en PostgreSQL 17 limpio (avance en la sección 2.4 del plan). Documento único por número (decisión del 8 dic) aplicado al esquema. Keycloak en producción (2.1.3) hecho y probado en local: carpeta `despliegue/` (PostgreSQL, Keycloak y Caddy; guía en `despliegue/README.md`). Contenedores de la API, el chatbot y el frontend (2.1.5), variables de producción (2.1.6) y dependencias del chatbot (2.1.8) hechos: la pila completa pasa las 10 pruebas en local. Copias de seguridad (2.1.9) hechas y probadas, con restauración. Lo obligatorio de la Fase 2 queda completo, salvo 2.1.1 (credenciales nuevas, a cargo del equipo). Pendiente para el 9 dic: repetir la compilación ARM64 del chatbot (se canceló; ya había instalado todas las dependencias). Fase 3 preparada el 9 dic: guía `despliegue/SERVIDOR.md` y scripts en `despliegue/servidor/` (endurecimiento, `.env`, DuckDNS), ruta `/api/v1/salud` y aviso de copias con Healthchecks.io. Falta que el equipo cree la instancia en Oracle y siga la guía. Para eso hacen falta la llave de Groq, el subdominio de DuckDNS y, cuando exista, la llave nueva de Google Calendar. La compilación ARM64 del chatbot se comprueba al construir en el VPS.

En el segundo equipo, el entorno local ya está listo: `keycloak/.env` con `KC_ADMIN_PASSWORD`, `backend/.env` con las variables `KEYCLOAK_*` y Calendar desactivado, y los usuarios de prueba en `backend/credentials/usuarios-prueba.env`. Si el contenedor se apaga: `docker compose up -d` en `keycloak/`.

Pasos originales (sección 7 de `FASE1_INFORME_ESTADO.md`), por si hay que repetirlo en otro equipo:

1. Levantar Keycloak con `keycloak/docker-compose.yml`, definiendo antes `KC_ADMIN_PASSWORD`.
2. Regenerar el secreto de `cardenas-admin` en la consola de Keycloak.
3. Agregar las variables `KEYCLOAK_*` a `backend/.env`.
4. Crear un administrador nuevo con `scripts/create-admin.js`.
5. Levantar la API y el frontend.
6. Hacer el recorrido con las 10 pruebas de la tabla 7.2.

**Recomendación para el recorrido:** al probar la API, desactivar la sincronización con Google Calendar (variable `GOOGLE_CALENDAR_CREDENTIALS_PATH` vacía) para no crear eventos reales en los calendarios de las sedes.

Al terminar, registrar los resultados en `FASE1_INFORME_ESTADO.md` y pasar a la **Fase 2** de `PLAN_DESPLIEGUE_VPS.md`, con el orden de prioridades de la sección 5 del informe.

---

## 10. Memoria de Claude Code

Las notas persistentes de Claude Code de este equipo están en:

`C:\Users\sebas\.claude\projects\C--Users-sebas-OneDrive-Desktop-Estudio-hackathon-gamificacion\memory\`

Archivos: `MEMORY.md` (índice), `project_context.md`, `repo-publico-secretos.md` y `despliegue-vps.md`. No se sincronizan con la cuenta.

Para que el otro equipo las tenga, copien esa carpeta a `C:\Users\<usuario>\.claude\projects\<carpeta-del-proyecto>\memory\`. El nombre de la carpeta del proyecto es la ruta del proyecto en ese equipo, con los separadores cambiados por guiones. La información esencial de esas notas ya está en este documento.

---

## 11. Convenciones de trabajo

- **Commits:** mensajes en español, estilo `fix(area): descripción`. Terminar con la línea `Co-Authored-By` que indique la sesión de Claude Code.
- **Antes de subir a `Union`:** correr `npm test` en `backend/` y compilar el frontend (`npx vite build` en `frontend/`).
- **Nunca subir** archivos con credenciales (`.env`, llaves JSON). Los documentos internos sí están en el repositorio por decisión del equipo: no escribir en ellos valores de llaves ni contraseñas.
- **Pedir confirmación** antes de acciones irreversibles: borrar tablas o aplicar migraciones destructivas en una base compartida, o hacer push forzado.
- **Mantener sincronizados** el `.md` y el `.docx` de cada documento para el cliente.
