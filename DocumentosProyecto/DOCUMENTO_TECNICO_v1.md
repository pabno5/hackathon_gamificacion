# Documento Técnico — Plataforma Cárdenas Visión

**Grupo:** Boyacoding UX · **Cliente:** Cárdenas Visión
**Versión:** 1 (borrador para revisión) · **Fecha:** 21 de noviembre de 2026
**Base:** Requerimientos y Alcance, versión 2.

**Propósito:** definir cómo se construye, se conecta y se despliega la plataforma: componentes, base de datos, autenticación, integraciones, seguridad y operación. No define tiempos; el cronograma es un documento aparte.

> Los puntos marcados **[Por especificar]** necesitan información o una decisión de la clínica. Están consolidados en la sección 14.

---

## 1. Decisiones de arquitectura

| # | Decisión | Qué significa |
|---|---|---|
| D1 | **La plataforma y su base de datos se instalan en el servidor propio de la clínica** | Página pública, portal del personal, API, base de datos y servicio de autenticación corren en el servidor de la clínica. Los datos de citas, empleados y pacientes no salen de sus instalaciones. |
| D2 | **La autenticación se hace con Keycloak** | Keycloak es un servidor de identidad de código abierto. Gestiona usuarios, contraseñas, roles, sesiones, recuperación de contraseña y autenticación en dos pasos (MFA). Se instala en el mismo servidor. |
| D3 | **La base de datos es PostgreSQL** | Una sola instancia de PostgreSQL con dos bases separadas: una para la plataforma y otra para Keycloak. Reemplaza al servicio en la nube que se usaba en el desarrollo. |
| D4 | **El chatbot se aloja en un servicio externo** | El servidor de la clínica no tiene capacidad para el modelo del chatbot. El chatbot solo maneja los documentos públicos de la clínica y preguntas anónimas; no recibe datos de pacientes. |
| D5 | **Despliegue con contenedores (Docker)** | Cada componente corre en su propio contenedor, con configuración reproducible y actualizaciones controladas. **[Por especificar]** que el servidor lo permita. |
| D6 | **Un único punto de entrada con HTTPS** | Un proxy inverso (Nginx) recibe todo el tráfico, aplica el certificado y lo reparte a cada componente. Solo ese punto queda expuesto a internet. |

---

## 2. Vista general de la arquitectura

| Componente | Tecnología | Dónde corre | Función |
|---|---|---|---|
| Proxy inverso | Nginx | Servidor de la clínica | Punto de entrada único, HTTPS, archivos de la página web |
| Página pública y portal del personal | React + TypeScript (archivos estáticos) | Servidor de la clínica | Interfaz para visitantes y personal |
| API | Node.js + Express | Servidor de la clínica | Reglas de negocio, agenda, administración, gamificación, notificaciones |
| Tareas programadas | Dentro de la API | Servidor de la clínica | Sincronización con Google Calendar y envío de recordatorios |
| Servicio de identidad | Keycloak | Servidor de la clínica | Inicio de sesión, roles, MFA, recuperación de contraseña |
| Base de datos | PostgreSQL | Servidor de la clínica | Datos de la plataforma y de Keycloak |
| Chatbot | Python (FastAPI) + modelo de lenguaje | Servicio externo en la nube | Responde preguntas con los documentos de la clínica |
| Google Calendar | API de Google | Nube de Google | Un calendario por sede |
| WhatsApp Business | API de WhatsApp (Meta o proveedor) | Nube del proveedor | Notificaciones a pacientes |
| Correo | Servidor SMTP | **[Por especificar]** | Recuperación de contraseña y avisos |
| Sistema de historias clínicas | **[Por especificar]** | **[Por especificar]** | Fuente de los datos del paciente (integración futura) |

**Recorrido típico:** el recepcionista abre el portal; Nginx le entrega la aplicación; el inicio de sesión lo atiende Keycloak; con el token que entrega Keycloak, el portal llama a la API; la API valida el token, aplica las reglas, lee y escribe en PostgreSQL, y avisa a Google Calendar y a WhatsApp cuando corresponde.

---

## 3. Módulos funcionales

| Módulo | Qué hace | Componentes | Requerimientos |
|---|---|---|---|
| Página pública | Servicios, especialidades, EPS, contacto, alto contraste | Nginx, frontend | LP-01 a LP-05 |
| Chatbot | Responde preguntas con los documentos de la clínica; el administrador gestiona los PDF | Chatbot externo, API (gestión de documentos) | BOT-01 a BOT-07 |
| Acceso | Inicio y cierre de sesión, roles, MFA, recuperación de contraseña | Keycloak, frontend, API | AU-01 a AU-07 |
| Agendamiento | Citas presenciales y telefónicas, calendario, disponibilidad, turnos, bloqueos, cancelación con motivo | Frontend, API, PostgreSQL, Google Calendar | CIT-01 a CIT-10 |
| Administración | Empleados, médicos, especialidades, sedes, reportes y auditoría | Frontend, API, Keycloak, PostgreSQL | ADM-01 a ADM-09 |
| Gamificación | Tour guiado, progreso por uso real, panel del administrador | Frontend, API, PostgreSQL | GAM-01 a GAM-09 |
| Notificaciones | Avisos de cita por WhatsApp y correo | API, PostgreSQL, WhatsApp, SMTP | NOT-01 a NOT-06 |
| Integración con el sistema de historias clínicas | Consulta de datos del paciente | API, sistema de la clínica | INT-01 a INT-04 **[Por especificar]** |
| Auditoría | Registro de quién hizo qué y cuándo | PostgreSQL (disparadores), API | ADM-07, NF-03 |
| Punto de conexión para agente de voz | Recibe citas de un agente telefónico externo | API | Preparado, no se entrega (sección 5 de Requerimientos) |

---

## 4. Autenticación con Keycloak

### 4.1 Configuración

| Elemento | Configuración propuesta |
|---|---|
| Realm (espacio de usuarios) | Uno solo para la clínica |
| Cliente `portal-web` | Cliente público. Inicio de sesión con el flujo estándar OpenID Connect (código de autorización con PKCE). No guarda secretos en el navegador |
| Cliente `api` | La API solo valida los tokens que emite Keycloak. La validación es local, con las llaves públicas de Keycloak: no hace una consulta a Keycloak por cada petición |
| Cliente `api-admin` | Cuenta de servicio de la API con permisos mínimos para crear, desactivar y reactivar usuarios del personal |
| Roles | `admin`, `medico`, `recepcionista`. Viajan en el token y la API los usa para autorizar cada acción |
| Usuarios | Solo el personal de la clínica. Los pacientes no tienen cuenta |

### 4.2 Funciones que asume Keycloak

| Función | Cómo se resuelve |
|---|---|
| Inicio de sesión | Página de inicio de sesión de Keycloak con la imagen visual de la clínica |
| Recuperar contraseña (AU-03) | Flujo de Keycloak "¿olvidó su contraseña?", por correo |
| Autenticación en dos pasos (AU-07) | Código temporal con una aplicación de autenticación en el celular. **[Por especificar]** para qué roles es obligatoria; la propuesta es obligatoria para administradores |
| Política de contraseñas | Longitud mínima, complejidad y no repetir las últimas. **[Por especificar]** las reglas exactas |
| Bloqueo por intentos fallidos | Bloqueo temporal de la cuenta tras varios intentos fallidos |
| Duración de la sesión | Tokens de corta duración que se renuevan solos; la sesión se cierra tras un tiempo de inactividad. **[Por especificar]** el tiempo de inactividad |

### 4.3 Alta y baja de empleados

1. El administrador crea al empleado en el portal (nombre, documento, correo, rol).
2. La API crea el usuario en Keycloak con su rol. Keycloak le envía un correo para que defina su contraseña: nadie más la conoce.
3. La API crea el registro del empleado en la base de datos y prepara su progreso de gamificación.
4. Al desactivar a un empleado, la API lo desactiva en Keycloak (no puede iniciar sesión) y en la base de datos, en la misma operación.

### 4.4 Administración de Keycloak

La consola de administración de Keycloak solo es accesible desde la red interna de la clínica o por conexión segura (VPN). No queda expuesta a internet. El día a día del personal se gestiona desde el portal, no desde la consola.

---

## 5. Base de datos

### 5.1 Organización

| Elemento | Definición |
|---|---|
| Motor | PostgreSQL 16 o superior. **[Por especificar]** si la clínica ya tiene una instancia de PostgreSQL que deba usarse |
| Bases | `cardenas_app` (datos de la plataforma) y `keycloak` (datos de identidad), separadas |
| Usuarios de base de datos | Uno por componente, con el mínimo de permisos: la API solo opera sobre `cardenas_app`; Keycloak solo sobre `keycloak`; un usuario de solo lectura para las copias de seguridad |
| Acceso | Solo desde la red interna del servidor. El puerto de PostgreSQL no se expone a internet |
| Cambios de estructura | Scripts de migración versionados, aplicados en orden y con copia de seguridad previa |
| Datos de partida | Base limpia. No se migran datos de otros sistemas |
| Volumen estimado | Del orden de cientos de MB por año con 5.000 pacientes; el registro de auditoría es lo que más crece |

### 5.2 Modelo de datos

| Grupo | Tabla | Para qué | Frente a la versión actual |
|---|---|---|---|
| Personal | `personas` | Datos personales de los empleados | Ya no guarda pacientes |
| | `empleados` | Vínculo de la persona con su usuario en Keycloak, estado y primer ingreso | La columna de identidad pasa a guardar el identificador de Keycloak |
| | `roles` | Catálogo de roles | Debe coincidir con los roles de Keycloak |
| | `medicos`, `medico_especialidad`, `medico_sede` | Médicos, sus especialidades y las sedes donde atienden | Sin cambios |
| Catálogos | `especialidades`, `sedes` | Especialidades y sedes (cada sede con su Google Calendar) | Sin cambios |
| Pacientes | `pacientes` | Datos mínimos para agendar y avisar: documento, nombre, teléfono, correo, consentimiento para recibir mensajes y, a futuro, el identificador del paciente en el sistema de la clínica | **Nueva.** Sin datos clínicos. **[Por especificar]** según el punto P6 de Requerimientos |
| Agenda | `citas` | Citas con paciente, médico, sede, fecha, hora, estado, canal y motivo de cancelación | Pasa a referirse a `pacientes` |
| | `configuracion_agenda` | Jornada y duración de los turnos | Sin cambios |
| | `bloqueos_agenda` | Turnos bloqueados por médico y fecha | Sin cambios |
| Gamificación | `gamificacion_features` | Funciones que mide el tour, por rol | Se retiran las de pacientes e historia clínica |
| | `gamificacion_progreso` | Funciones usadas por cada empleado | Sin cambios |
| | `gamificacion_sesiones_tour` | Activaciones del tour y su finalización | Sin cambios |
| Notificaciones | `notificaciones` | Cada aviso: cita, canal (WhatsApp o correo), tipo, plantilla, estado (pendiente, enviada, entregada, leída, fallida), fecha programada y fecha de envío | **Nueva** |
| Integración | `integracion_registro` | Registro de cada consulta al sistema de historias clínicas | **Nueva.** **[Por especificar]** cuando se conozca el sistema |
| Auditoría | `audit_log` | Cambios en las tablas críticas: tabla, acción, datos anteriores y nuevos, empleado y fecha | Sin cambios |
| Eliminadas | `historias_clinicas`, `documentos` | — | Se eliminan junto con el módulo de historia clínica |

**Vistas:** `v_gamificacion_resumen` (avance de cada empleado para el panel del administrador) y `v_disponibilidad_medicos`.

### 5.3 Reglas que garantiza la base de datos

- La hora de fin de una cita es posterior a la de inicio.
- Una cita cancelada siempre tiene motivo de cancelación.
- No hay dos pacientes con el mismo número de documento.
- Cada evento de Google Calendar corresponde a una sola cita.
- Los registros se marcan como eliminados en lugar de borrarse, para conservar el historial.
- Cada cambio en citas, empleados y datos personales queda en el registro de auditoría con el empleado que lo hizo.
- La API impide que un médico tenga dos citas a la misma hora, aun si dos personas agendan a la vez.

### 5.4 Retención de datos

**[Por especificar]** cuánto tiempo se conservan el registro de auditoría, las notificaciones enviadas y las citas antiguas. Debe acordarse con la política de tratamiento de datos de la clínica (Ley 1581 de 2012).

---

## 6. Despliegue en el servidor de la clínica

### 6.1 Contenedores

| Contenedor | Expuesto a internet | Datos persistentes |
|---|---|---|
| Nginx (incluye la página web) | Sí: puertos 443 (HTTPS) y 80 (solo redirige a HTTPS) | Certificados |
| API | No (solo a través de Nginx) | No |
| Keycloak | Solo la página de inicio de sesión, a través de Nginx | No (usa PostgreSQL) |
| PostgreSQL | No | Sí: volumen de datos |

Los contenedores se reinician solos si fallan o si se reinicia el servidor.

### 6.2 Dominio y certificado

- Dominio propio de la clínica, con dos direcciones: una para la página pública y el portal, y otra para el inicio de sesión de Keycloak. **[Por especificar]** si la clínica ya tiene dominio.
- Certificado HTTPS gratuito que se renueva solo (Let's Encrypt), o el certificado propio de la clínica. Requiere que el dominio apunte a la IP pública del servidor.

### 6.3 Capacidad estimada del servidor

Estimación del equipo, a confirmar con las características reales del servidor:

| Componente | Memoria aproximada |
|---|---|
| Sistema operativo y Docker | 1 GB |
| PostgreSQL | 1 GB |
| Keycloak | 1 a 1,5 GB |
| API | 0,5 GB |
| Nginx | Menos de 0,1 GB |
| **Total** | **Mínimo 4 GB; recomendado 8 GB**, 2 a 4 núcleos y 50 a 100 GB de disco (incluye copias de seguridad locales) |

**[Por especificar]** características reales del servidor y si comparte recursos con otros programas.

### 6.4 Configuración y secretos

- Las contraseñas y llaves de producción se generan nuevas para este despliegue. Ninguna se reutiliza del ambiente de desarrollo.
- Se guardan en archivos de configuración del servidor, con acceso restringido, y nunca en el repositorio de código.

### 6.5 Ambientes

| Ambiente | Dónde | Para qué |
|---|---|---|
| Desarrollo | Equipos del grupo | Construir y probar con datos sintéticos |
| Pruebas | **[Por especificar]** | Validar cada versión antes de producción, con datos sintéticos |
| Producción | Servidor de la clínica | Uso real |

### 6.6 Actualizaciones

1. Copia de seguridad de las bases de datos.
2. Instalación de la nueva versión de los contenedores.
3. Migraciones de la base de datos, si las hay.
4. Comprobación de que todo responde.
5. Si algo falla, regreso inmediato a la versión anterior.

---

## 7. Conexiones e integraciones

| # | Origen | Destino | Para qué | Protocolo | Autenticación |
|---|---|---|---|---|---|
| C1 | Navegador | Nginx | Página pública y portal | HTTPS (443) | — |
| C2 | Navegador | Keycloak (por Nginx) | Inicio de sesión | HTTPS, OpenID Connect | Usuario, contraseña y MFA |
| C3 | Navegador (página pública) | Chatbot externo | Preguntas al chatbot | HTTPS | Pública, con límite de consultas por IP |
| C4 | API | PostgreSQL | Datos de la plataforma | Red interna | Usuario de base de datos |
| C5 | Keycloak | PostgreSQL | Datos de identidad | Red interna | Usuario de base de datos |
| C6 | API | Keycloak | Validar tokens y gestionar usuarios del personal | Red interna | Llaves públicas y cuenta de servicio |
| C7 | API | Chatbot externo | Subir y eliminar documentos del chatbot | HTTPS saliente | Secreto compartido |
| C8 | API | Google Calendar | Crear, actualizar y eliminar eventos | HTTPS saliente | Cuenta de servicio de Google |
| C9 | API | WhatsApp Business | Enviar notificaciones | HTTPS saliente | Token del proveedor |
| C10 | WhatsApp Business | API | Estado de entrega de los mensajes | HTTPS entrante | Firma del proveedor verificada |
| C11 | API y Keycloak | Servidor de correo | Avisos y recuperación de contraseña | SMTP con cifrado (587) | Usuario del correo |
| C12 | API | Sistema de historias clínicas | Datos del paciente | **[Por especificar]** | **[Por especificar]** |
| C13 | Agente de voz externo | API | Crear citas telefónicas | HTTPS entrante | Llave de acceso. Desactivado hasta que se contrate esa fase |
| C14 | Equipo técnico | Servidor | Instalación, actualizaciones y soporte | SSH o VPN | **[Por especificar]** |

**Reglas del cortafuegos del servidor:** entrada solo por los puertos 443 y 80. Salida HTTPS hacia Google, WhatsApp, el chatbot externo y el correo. PostgreSQL, la API y la consola de Keycloak no aceptan conexiones desde internet.

---

## 8. Chatbot (servicio externo)

| Elemento | Definición |
|---|---|
| Componentes | Servicio web en Python (FastAPI), modelo de búsqueda semántica, índice de documentos y modelo de lenguaje en la nube |
| Datos que maneja | Solo los PDF que sube el administrador y las preguntas de los visitantes. No recibe ni guarda datos de pacientes |
| Seguridad | Solo acepta llamadas desde el dominio de la clínica; máximo de consultas por IP; los endpoints de gestión de documentos exigen un secreto que solo conoce la API |
| Capacidad | Aproximadamente 1 GB de memoria |
| Titular de la cuenta del servicio y del modelo de lenguaje | **[Por especificar]** |

---

## 9. Notificaciones por WhatsApp y correo

| Paso | Qué ocurre |
|---|---|
| 1 | Se crea, reprograma o cancela una cita. La API registra el aviso en la tabla `notificaciones` |
| 2 | Para los recordatorios, una tarea programada busca las citas próximas y registra el aviso a la hora definida |
| 3 | La API envía el mensaje con una plantilla aprobada por Meta, solo si el paciente dio su consentimiento. Si no tiene WhatsApp, se envía por correo |
| 4 | WhatsApp informa a la API si el mensaje fue entregado o leído, y el estado queda registrado |
| 5 | Si un envío falla, se reintenta un número limitado de veces y queda marcado para que el personal lo vea |

**[Por especificar]:** con cuánta anticipación se envía el recordatorio, en qué horario se permite enviar mensajes, el texto de las plantillas y si se usa la API de Meta directamente o un proveedor.

---

## 10. Seguridad

| Área | Medida |
|---|---|
| Comunicaciones | HTTPS en todo el tráfico externo |
| Identidad | Keycloak: MFA, política de contraseñas, bloqueo por intentos fallidos y sesiones con caducidad |
| Autorización | Cada acción de la API verifica el rol del token. Cada rol ve solo sus pantallas y sus datos |
| API | Validación de todos los datos de entrada, límite de peticiones por IP, cabeceras de seguridad y mensajes de error sin detalles internos |
| Base de datos | No expuesta a internet, usuarios con permisos mínimos y registro de auditoría |
| Secretos | Generados para producción y fuera del repositorio |
| Datos personales | Los datos de pacientes y empleados quedan en las instalaciones de la clínica. Solo se guarda lo mínimo necesario para agendar y avisar. Cumplimiento de la Ley 1581 de 2012 |

---

## 11. Operación

| Tarea | Frecuencia propuesta |
|---|---|
| Copia de seguridad de las dos bases de datos | Diaria, automática. Se conservan 7 copias diarias y 4 semanales |
| Copia fuera del servidor | Diaria. **[Por especificar]** dónde se guarda |
| Prueba de restauración de una copia | Mensual |
| Revisión de que todos los servicios respondan | Continua, con alerta automática por correo. **[Por especificar]** quién recibe las alertas |
| Renovación del certificado HTTPS | Automática; revisión mensual |
| Actualizaciones de seguridad del sistema operativo, PostgreSQL, Keycloak y las librerías de la plataforma | Mensual, y de inmediato ante vulnerabilidades críticas |
| Revisión de los registros de la aplicación | Semanal; rotación automática para no llenar el disco |
| Cambios de versión de las APIs externas (Google, WhatsApp, modelo de lenguaje) | Cuando el proveedor los anuncie |
| Gestión de usuarios del personal | Desde el portal, por el administrador de la clínica |

---

## 12. Límites técnicos de la plataforma

### 12.1 Capacidad y uso

| Elemento | Límite | Nota |
|---|---|---|
| Usuarios del personal en simultáneo | Pensada para decenas de usuarios a la vez | Se confirma con las pruebas de carga (NF-12) |
| Peticiones a la API | 300 cada 15 minutos por dirección IP | Protección contra abuso. Si todo el personal sale a internet por una misma IP, el límite se ajusta en la instalación |
| Consultas al chatbot | 20 por minuto por dirección IP; hasta 500 caracteres por pregunta | Protege la cuota del modelo de lenguaje. Ajustable |
| Documentos del chatbot | Solo PDF, hasta 15 MB cada uno | Cada documento nuevo tarda unos minutos en procesarse |
| Calendario de citas | Muestra hasta 2.000 citas | Límite actual de la vista. Suficiente para el volumen previsto |
| Consulta de disponibilidad | Hasta 14 días por consulta | |
| Duración de un turno | Entre 5 y 240 minutos | Configurable por el administrador |
| Sincronización con Google Calendar | Las citas se envían al calendario al momento. Las cancelaciones hechas en Google se reflejan cada 15 minutos, para los próximos 30 días | Una cita creada directamente en Google Calendar no entra a la plataforma |
| Idioma y navegadores | Español. Versiones actuales de Chrome, Edge, Firefox y Safari, en computador y celular | No es una aplicación móvil nativa |

### 12.2 Disponibilidad y recuperación

| Elemento | Límite |
|---|---|
| Alta disponibilidad | **No incluida.** La plataforma corre en un solo servidor: si el servidor, la energía o el internet de la clínica fallan, el portal deja de estar disponible. El chatbot externo sigue respondiendo |
| Pérdida máxima de datos ante una falla grave | Hasta 24 horas, porque la copia de seguridad es diaria. Una frecuencia mayor se puede configurar si la clínica lo requiere |
| Tiempo de recuperación ante una falla grave | Depende de que el servidor (o uno de reemplazo) esté disponible y de que exista la copia fuera del servidor. **[Por especificar]** el tiempo objetivo |
| Servicios externos | Si Google, WhatsApp, el proveedor de correo o el modelo de lenguaje fallan, la función afectada se detiene. El resto de la plataforma sigue funcionando y los avisos pendientes se reintentan |

---

## 13. Responsabilidades y límites

### 13.1 Quién se encarga de qué

| Área | Equipo de desarrollo | Clínica |
|---|---|---|
| Servidor físico, energía, respaldo eléctrico y refrigeración | — | Responsable |
| Red local, proveedor de internet, IP pública y dominio | Indica la configuración que se necesita | Responsable |
| Instalación y configuración de la plataforma, Keycloak y PostgreSQL | Responsable | Da el acceso al servidor |
| Copias de seguridad | Configura las copias automáticas y su restauración | Guarda y conserva la copia fuera del servidor |
| Usuarios del personal | Crea el primer administrador | Crea y gestiona los demás usuarios desde el portal |
| Credenciales de producción | Las genera durante la instalación y las entrega en un acta | Las custodia. El equipo solo usa los accesos que la clínica le habilite |
| Cuentas con terceros (Google Calendar, WhatsApp Business, correo, dominio) | Las configura en la plataforma | Las contrata a su nombre y asume su costo |
| Contenido: documentos del chatbot, textos de la página y plantillas de WhatsApp | Redacta las plantillas y carga el contenido inicial | Entrega y aprueba el contenido y lo mantiene actualizado |
| Tratamiento de datos personales (Ley 1581 de 2012) | Implementa las medidas técnicas de protección | Es responsable del tratamiento, de la política de datos y de las autorizaciones de los pacientes |
| Corrección de errores en las funciones entregadas | Responsable, durante el periodo acordado | Reporta los errores con el detalle para reproducirlos |
| Tareas de operación de la sección 11 después de la entrega | Según lo que se acuerde | Debe designar un responsable |

### 13.2 Fuera de la responsabilidad del equipo de desarrollo

- Fallas del hardware, la energía, el internet o la red de la clínica, y la pérdida de datos cuando no exista una copia de seguridad fuera del servidor.
- Interrupciones, cambios de condiciones o cambios de precio de servicios de terceros: Google, Meta (WhatsApp), el proveedor de correo, el modelo de lenguaje y el alojamiento del chatbot. Incluye el rechazo de plantillas de WhatsApp por parte de Meta.
- Fallas causadas por cambios en el servidor o en la configuración hechos por personas ajenas al equipo, o por otros programas instalados en el mismo servidor.
- Incidentes de seguridad originados en credenciales compartidas, contraseñas débiles, equipos de la clínica comprometidos o accesos ajenos a la plataforma.
- La exactitud de las respuestas del chatbot cuando los documentos que lo alimentan estén desactualizados o incompletos. El chatbot es una herramienta de apoyo administrativo y no reemplaza el criterio médico.
- La integración con el sistema de historias clínicas mientras su alcance no esté definido. Depende de lo que permitan el sistema y su proveedor.
- El uso de datos reales de pacientes antes de completar la auditoría de seguridad.

### 13.3 Alcance de este documento

Las funciones, componentes e integraciones que no aparecen en este documento ni en Requerimientos y Alcance (versión 2) quedan fuera del alcance. Cualquier cambio o ampliación se evalúa y se acuerda por separado.

---

## 14. Puntos por especificar

### Servidor e infraestructura
1. Sistema operativo, procesador, memoria y disco del servidor, y si comparte recursos con otros programas.
2. Si se permite usar Docker en el servidor.
3. Si la clínica tiene dominio propio y quién administra su configuración.
4. IP pública fija y posibilidad de abrir los puertos 80 y 443.
5. Cómo se conecta el equipo técnico al servidor (SSH o VPN) y con qué permisos.
6. Dónde se guardan las copias de seguridad fuera del servidor.
7. Dónde vive el ambiente de pruebas.
8. Si la clínica ya tiene una instancia de PostgreSQL que deba usarse.
9. Quién recibe las alertas de monitoreo.

### Acceso y seguridad
10. Para qué roles es obligatoria la autenticación en dos pasos.
11. Reglas de la política de contraseñas y tiempo de inactividad para cerrar sesión.
12. Si el personal debe iniciar sesión con una cuenta que ya tiene en otro sistema de la clínica (por ejemplo, el correo corporativo). Keycloak lo permite.

### Datos
13. Datos mínimos del paciente que se guardan para agendar y avisar (punto P6 de Requerimientos).
14. Tiempos de retención del registro de auditoría, las notificaciones y las citas antiguas.

### Integraciones
15. Información del sistema de historias clínicas (sección 6.3 de Requerimientos), y si está en el mismo servidor.
16. Servidor de correo que se usará (correo propio de la clínica o un servicio externo).
17. Proveedor de WhatsApp Business, anticipación de los recordatorios, horario de envío y texto de las plantillas.
18. Titular de la cuenta del servicio externo del chatbot y del modelo de lenguaje.

### Operación
19. Tiempo objetivo de recuperación ante una falla grave del servidor.
20. Quién asume las tareas de operación de la sección 11 después de la entrega.

---

## 15. Firma y aceptación

Con la firma de este documento, cada parte confirma que revisó la arquitectura, las decisiones de la sección 1, los límites de las secciones 12 y 13 y los puntos por especificar de la sección 14. Los puntos que sigan abiertos se resolverán por escrito antes de iniciar la instalación.

| | Por Cárdenas Visión | Por Boyacoding UX |
|---|---|---|
| Nombre | | |
| Cargo | | |
| Firma | | |
| Fecha | | |
