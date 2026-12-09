# Requerimientos y Alcance — Plataforma Cárdenas Visión (Versión 2)

**Grupo:** Boyacoding UX · **Cliente:** Cárdenas Visión
**Fecha:** 21 de noviembre de 2026
**Propósito:** validar con la clínica si estos son los requerimientos que necesita. Esta versión incorpora los cambios que la clínica comunicó después de la versión 1.

**Fuentes:** Propuesta Técnica (marzo 2026), Cronograma de Actividades (16 semanas), documentos de diseño del proyecto y las indicaciones más recientes de la clínica. El detalle de arquitectura, base de datos y despliegue está en el **Documento Técnico, versión 1**.

---

## Cómo validar este documento

1. Revise primero la sección 1, que resume qué cambió frente a la versión 1.
2. Revise cada requerimiento de las secciones 2 y 3. Marque en la columna **Validación** una de estas opciones: **Sí** (es correcto), **No** (no lo necesitamos) o **Ajustar** (necesita cambios; escriba cuáles).
3. Revise la sección 4 (lo que **no** se incluye) y la sección 5 (lo que se **prepara pero no se entrega**), y confirme que no necesita nada de allí en esta fase.
4. Lea la sección 6 (lo que necesitamos de la clínica) y la sección 7 (efecto en costos).
5. Responda los puntos de la sección 8. Son las decisiones y la información que nos faltan para avanzar.
6. Indique si falta algún requerimiento que necesite.

---

## 1. Qué cambió frente a la versión 1

| Cambio | Efecto en el alcance |
|---|---|
| **Se elimina el registro de pacientes y la historia clínica** | La clínica ya guarda las historias clínicas en su propio sistema y no quiere duplicar información. La plataforma **no** registra pacientes ni guarda historias clínicas. Se eliminan los requerimientos PAC-01 a PAC-06 y HC-01 a HC-06. |
| **Se añade una conexión con el sistema de la clínica** | La plataforma debe poder compartir información del paciente con el sistema donde la clínica guarda las historias. **Todavía no conocemos ese sistema**, así que no podemos definir qué se puede hacer. Ver sección 2.7 y punto P5. |
| **La plataforma y su base de datos se despliegan en un servidor propio de la clínica** | Los datos del sistema, incluidas las citas y los usuarios del personal, quedan en el servidor de la clínica. Ese servidor no soporta el chatbot, por lo que el **chatbot sigue en un servicio externo en la nube**. Si la clínica no tiene dominio propio, se registra uno y su costo se incluye en los gastos. Ver NF-07 a NF-09. |
| **La autenticación pasa a Keycloak y la base de datos a PostgreSQL** | Ambos se instalan en el servidor de la clínica y reemplazan al servicio en la nube que se usaba en el desarrollo. Keycloak gestiona el inicio de sesión, los roles, la recuperación de contraseña y la autenticación en dos pasos. Ver NF-19, NF-20 y el punto P4. |
| **Se añaden las notificaciones por WhatsApp Business** | La clínica asume el costo del servicio de WhatsApp. El equipo implementa las notificaciones. Ver sección 2.8. |

El resto de los requerimientos se mantiene como en la versión 1, con ajustes menores donde los cambios anteriores lo exigen.

---

## 2. Requerimientos funcionales

### 2.1 Página pública

| ID | Requerimiento | Detalle | Validación |
|---|---|---|---|
| LP-01 | Información de servicios, especialidades y EPS | | |
| LP-02 | Datos de contacto (teléfono, dirección, horarios) | Sin agendamiento web (ver punto P1) | |
| LP-03 | Chatbot disponible 24/7 | Responde con base en los documentos de la clínica | |
| LP-04 | Acceso al portal del personal | | |
| LP-05 | Alto contraste y accesibilidad | Incluye revisión según las pautas WCAG | |

### 2.2 Acceso y seguridad de usuarios

| ID | Requerimiento | Detalle | Validación |
|---|---|---|---|
| AU-01 | Ingreso con correo y contraseña | | |
| AU-02 | Sesión persistente y cierre de sesión | | |
| AU-03 | Recuperar contraseña por correo | | |
| AU-04 | Detectar el primer ingreso y activar el tour guiado | | |
| AU-05 | Roles y permisos: recepción, médico y administrador | Cada rol ve solo sus pantallas. Sin historia clínica, el rol médico se limita a su agenda de citas (ver punto P7) | |
| AU-06 | Completar el perfil en el primer acceso | | |
| AU-07 | Autenticación en dos pasos (MFA) para el personal | | |

### 2.3 Agendamiento de citas

| ID | Requerimiento | Detalle | Validación |
|---|---|---|---|
| CIT-01 | Crear cita | Paciente, médico, especialidad, fecha, hora, sede y motivo. El paciente se identifica por su documento (ver puntos P5 y P6) | |
| CIT-02 | Flujo presencial | Recepcionista en la sede | |
| CIT-03 | Flujo telefónico (call center) | Mismo formulario, con el canal "telefónico" | |
| CIT-04 | Estados de la cita | Pendiente, confirmada, en atención, completada, cancelada y no asistió | |
| CIT-05 | Calendario visual | Por día, semana y mes | |
| CIT-06 | Un Google Calendar por sede | La clínica entrega el acceso a cada calendario | |
| CIT-07 | Sincronización con Google Calendar | Las citas se reflejan en el calendario. Si se borra el evento en Calendar, la cita se cancela en la plataforma. No se crean citas desde Calendar | |
| CIT-08 | Validar la disponibilidad y evitar choques de horario | | |
| CIT-09 | Horarios disponibles según turnos, almuerzo y bloqueos | Configurables por el administrador | |
| CIT-09b | Buscar la próxima disponibilidad por especialidad y sede | | |
| CIT-10 | Cancelar la cita con motivo obligatorio | | |

### 2.4 Administración

| ID | Requerimiento | Detalle | Validación |
|---|---|---|---|
| ADM-01 | Crear empleados con su rol | | |
| ADM-02 | Desactivar y reactivar empleados | | |
| ADM-03 | Lista de empleados con rol, estado y avance de inducción | | |
| ADM-05 | Gestionar especialidades | | |
| ADM-06 | Gestionar médicos y sus especialidades y sedes | | |
| ADM-07 | Registro de auditoría | Quién hizo qué y cuándo | |
| ADM-08 | Gestionar sedes y su calendario | | |
| ADM-09 | Reportes de citas | Por estado, canal y sede | |

### 2.5 Gamificación

| ID | Requerimiento | Detalle | Validación |
|---|---|---|---|
| GAM-01 | Tour automático al primer ingreso, que el empleado no puede saltar | | |
| GAM-02 | Avance según el uso real de cada función | Las funciones medidas se ajustan a los módulos que quedan: se eliminan las de pacientes e historia clínica (ver punto P7) | |
| GAM-03 | Barra de progreso visible para el empleado | | |
| GAM-04 | El progreso se guarda en la base de datos | | |
| GAM-05 | El administrador ve el avance de todos en tiempo real | | |
| GAM-06 | Aviso al empleado al llegar al 100% | | |
| GAM-07 | El administrador puede reiniciar el tour de un empleado | | |
| GAM-08 | Puntos, insignias, niveles, rachas y tablero de logros | Ver punto P2 | |
| GAM-09 | Panel de bienestar laboral para supervisores | Ver punto P2 | |

### 2.6 Chatbot

| ID | Requerimiento | Detalle | Validación |
|---|---|---|---|
| BOT-01 | Disponible solo en la página pública, no en el portal del personal | | |
| BOT-02 | Responde con base en los PDF de la clínica | Protocolos, servicios y EPS | |
| BOT-03 | Responde sobre servicios, horarios, EPS y cómo agendar | | |
| BOT-04 | Redirige al contacto de la clínica si no sabe responder | | |
| BOT-05 | La clínica actualiza la base de conocimiento sin ayuda técnica | Subir y eliminar PDF desde el panel del administrador | |
| BOT-06 | Aviso legal visible | "Apoyo administrativo, no reemplaza el criterio médico" | |
| BOT-07 | Registro de conversaciones y de preguntas sin respuesta | Sirve para mejorar la base de conocimiento | |

### 2.7 Integración con el sistema de la clínica (nuevo, por definir)

La clínica guarda las historias clínicas en una aplicación propia y quiere que nuestra plataforma comparta información del paciente con ella, en lugar de duplicarla.

**No tenemos información sobre ese sistema.** No sabemos cómo se llama, quién lo provee, si ofrece una forma de conectarse (API, base de datos, intercambio de archivos) ni qué datos se pueden compartir. Por eso, estos requerimientos son una intención y **no se pueden estimar ni comprometer** hasta recibir la información de la sección 6.3.

| ID | Requerimiento | Detalle | Validación |
|---|---|---|---|
| INT-01 | Conexión con el sistema donde la clínica guarda las historias clínicas | **Por definir.** Depende de lo que ofrezca ese sistema | |
| INT-02 | Consultar los datos básicos del paciente al agendar una cita | **Por definir.** Hipótesis: buscar al paciente por su documento en el sistema de la clínica en lugar de registrarlo de nuevo | |
| INT-03 | Informar al sistema de la clínica las citas creadas, modificadas o canceladas | **Por definir.** La clínica debe indicar si lo necesita y en qué sentido | |
| INT-04 | Protección de los datos compartidos | Comunicación cifrada, acceso restringido y registro de cada consulta, conforme a la Ley 1581 de 2012 | |

> **Aclaración.** La Propuesta Técnica dejaba fuera la integración con sistemas de historia clínica electrónica. Con este cambio, la integración pasa a ser un requerimiento. Su alcance, tiempo y costo se definen cuando conozcamos el sistema; **puede modificar el cronograma y el presupuesto de la Propuesta**.

### 2.8 Notificaciones por WhatsApp Business y correo (nuevo)

La clínica asume el costo del servicio de WhatsApp Business. El equipo implementa las notificaciones.

| ID | Requerimiento | Detalle | Validación |
|---|---|---|---|
| NOT-01 | Enviar al paciente un recordatorio de su cita por WhatsApp Business | Antes de la fecha de la cita. La anticipación se define con la clínica | |
| NOT-02 | Notificar al paciente cuando su cita se crea, se reprograma o se cancela | | |
| NOT-03 | Enviar los mismos avisos por correo | Alternativa para pacientes sin WhatsApp | |
| NOT-04 | Mensajes con plantillas aprobadas | WhatsApp exige que las plantillas de mensaje sean aprobadas por Meta antes de usarse | |
| NOT-05 | Registro del consentimiento del paciente para recibir mensajes | WhatsApp exige que el paciente haya aceptado recibirlos (ver punto P6) | |
| NOT-06 | Registro de los mensajes enviados y su resultado | Para que el personal vea si un aviso llegó | |

> **Fuera de este requerimiento:** el chatbot en WhatsApp y el envío de SMS siguen fuera del alcance (sección 4). Si el paciente puede responder al mensaje para confirmar o cancelar la cita, es una decisión pendiente (punto P8).

---

## 3. Requerimientos no funcionales

| ID | Requerimiento | Detalle | Validación |
|---|---|---|---|
| NF-01 | Autenticación obligatoria y control de acceso por rol | | |
| NF-02 | Seguridad de la base de datos por rol | | |
| NF-03 | Auditoría de las acciones críticas | | |
| NF-04 | Protección contra abuso | Límite de peticiones y cabeceras seguras | |
| NF-05 | Soporte de varias sedes | | |
| NF-06 | Cifrado de las comunicaciones (HTTPS/TLS) | Requiere un dominio y un certificado | |
| NF-07 | Despliegue de la plataforma web y de su base de datos en el servidor propio de la clínica | Portal del personal, página pública, servicios internos, base de datos y servicio de autenticación | |
| NF-08 | Despliegue del chatbot en un servicio externo en la nube | El servidor de la clínica no soporta el chatbot | |
| NF-09 | Dominio propio para la plataforma | Si la clínica no tiene uno, se registra y su costo se incluye en los gastos | |
| NF-10 | Acceso desde internet al servidor de la clínica | Necesario para el portal, el chatbot y las notificaciones por WhatsApp (ver sección 6.2) | |
| NF-11 | Pruebas de usabilidad con el personal de la clínica | Requieren consentimiento informado firmado | |
| NF-12 | Pruebas de carga | | |
| NF-13 | Auditoría de ciberseguridad y pruebas de intrusión básicas | | |
| NF-14 | Cumplimiento de Habeas Data (Ley 1581 de 2012) | Datos reales de pacientes solo después de la auditoría de seguridad. Aplica también a lo que se comparta con el sistema de la clínica y a los mensajes de WhatsApp | |
| NF-15 | Tiempo de carga inferior a 3 segundos en 4G | | |
| NF-16 | Disponibilidad del 99% en horario laboral | Lunes a sábado, de 7 a. m. a 7 p. m. Para el portal depende del servidor y de la conexión a internet de la clínica | |
| NF-17 | Copias de seguridad automáticas de la base de datos y recuperación | Al quedar la base de datos en el servidor de la clínica, las copias ya no las hace un servicio externo. El equipo las configura; la clínica define dónde se guardan, preferiblemente fuera del propio servidor | |
| NF-18 | Manual técnico, manual de usuario y capacitación al personal | | |
| NF-19 | Autenticación del personal con Keycloak, instalado en el servidor de la clínica | Inicio de sesión, roles, recuperación de contraseña, autenticación en dos pasos y bloqueo por intentos fallidos. Los pacientes no tienen cuenta | |
| NF-20 | Base de datos PostgreSQL en el servidor de la clínica | Bases separadas para la plataforma y para Keycloak. No expuesta a internet | |

---

## 4. Fuera del alcance

Estos puntos **no** se incluyen en esta fase. Confirme que no los necesita ahora.

| Punto excluido | Detalle | Validación |
|---|---|---|
| Registro de pacientes | Se elimina: los datos del paciente viven en el sistema de la clínica | |
| Historia clínica | Se elimina: la clínica ya la guarda en su sistema | |
| Facturación y cobros | | |
| Aplicación móvil nativa | La web funciona en el celular | |
| Telemedicina y videoconsulta | | |
| Laboratorios y exámenes | La interfaz solo muestra "próximamente" | |
| Autorización de citas con las EPS | | |
| Analítica avanzada o inteligencia de negocio (BI) | | |
| Notificaciones por SMS | Se excluyen por presupuesto | |
| Chatbot en WhatsApp Business | Solo se implementan las notificaciones | |

---

## 5. Se preparará, pero no se entregará

Estos elementos **no** forman parte de la entrega. El equipo deja la plataforma lista para recibirlos, pero su configuración, pruebas y costos quedan para una fase posterior.

### 5.1 Agente de voz (recepcionista virtual)

| Elemento | Qué se prepara y qué no se entrega | Validación |
|---|---|---|
| Creación de citas telefónicas por un agente de voz | **Se prepara:** un punto de conexión seguro en la plataforma para que un agente externo cree citas. Evita choques de horario y sincroniza con Calendar | |
| Configuración del agente de voz y del flujo de integración | **No se entrega:** el agente en Vapi y el flujo en n8n | |
| Consulta de médicos, sedes y horarios libres por el agente | **No se entrega** | |
| Entrenamiento del agente con los protocolos reales de la clínica | **No se entrega** | |
| Tratamiento de datos en las llamadas | **No se entrega:** aviso al llamante y política de grabación | |
| Panel de supervisión de las llamadas | **No se entrega:** métricas de llamadas para el personal | |
| Telefonía y cuentas de terceros | **No se entrega:** la línea telefónica y las cuentas de Vapi y n8n, con sus costos | |

---

## 6. Lo que necesitamos de la clínica

### 6.1 General

- **Un responsable funcional** que valide los requerimientos y asista a las sesiones.
- **Documentos y protocolos actualizados** para el chatbot. Su calidad define la calidad de las respuestas.
- **Acceso al Google Calendar de cada sede.**
- **Personal disponible** para las pruebas de usabilidad y la capacitación, con **consentimiento informado firmado**.
- **Datos reales de pacientes solo después de la auditoría de seguridad.** Hasta entonces se trabaja con datos sintéticos.

### 6.2 Servidor propio

- **Características del servidor:** sistema operativo, procesador, memoria, disco y si ya tiene otros programas instalados. Con eso confirmamos qué cabe en él. Como referencia, la plataforma, Keycloak y PostgreSQL necesitan en conjunto un mínimo estimado de 4 GB de memoria (recomendado 8 GB), 2 a 4 núcleos y 50 a 100 GB de disco, incluidas las copias de seguridad locales. Es una estimación del equipo que debemos confirmar con las características reales.
- **Acceso técnico** al servidor para instalar y actualizar la plataforma, y quién lo administra.
- **Conexión a internet estable con dirección fija (IP pública)** y la posibilidad de abrir puertos. El portal, el chatbot y WhatsApp necesitan comunicarse con el servidor desde internet.
- **Dominio propio.** Si la clínica ya tiene uno, necesitamos acceso a su configuración. Si no, lo registramos y su costo se incluye en los gastos.
- **Energía y copias de seguridad:** respaldo eléctrico y un lugar para guardar las copias de la base de datos. Como los datos ahora viven en el servidor, un fallo del equipo sin copias externas significaría perderlos.
- **Quién administra el servidor** después de la entrega: actualizaciones, vigilancia y recuperación ante fallos.

### 6.3 Sistema donde la clínica guarda las historias clínicas

Para definir la integración (sección 2.7) necesitamos:

1. **Nombre del sistema y de su proveedor.**
2. **Un contacto técnico** del proveedor y su **autorización** para conectar otra aplicación. El proveedor puede cobrar por ello.
3. **Documentación técnica:** si ofrece una API, acceso a su base de datos, intercambio de archivos u otra forma de conexión.
4. **Un ambiente de pruebas** con datos de ejemplo, para no tocar datos reales.
5. **Qué información se necesita compartir** (por ejemplo, datos básicos del paciente) y **en qué sentido**: solo leer, solo enviar, o ambos.
6. **Si el sistema está en el servidor de la clínica o en la nube** del proveedor.

### 6.4 WhatsApp Business

La clínica asume el costo del servicio. Para implementar las notificaciones necesitamos:

1. **Una cuenta de WhatsApp Business verificada** a nombre de la clínica (cuenta de Meta Business).
2. **Un número de teléfono dedicado** para los mensajes, que no esté en uso en la aplicación común de WhatsApp.
3. **Un proveedor de WhatsApp Business**, o acceso directo a la API de WhatsApp. La clínica decide cuál y paga su tarifa.
4. **Aprobación de las plantillas de mensaje** por Meta. El equipo las redacta; la aprobación depende de Meta.
5. **El consentimiento de los pacientes** para recibir mensajes.
6. **El teléfono de cada paciente** (ver punto P6).

### 6.5 Cuentas y costos de terceros

- Chatbot en la nube: servicio de alojamiento y modelo de lenguaje.
- Servicio de correo para la recuperación de contraseña y los avisos.

---

## 7. Efecto en los costos mensuales de operación

Estimación orientativa con una tasa de COP 4.000 por dólar. Se calcula con los precios públicos de noviembre de 2026 y **no está medida**. Se basa en unos 5.000 usuarios registrados, uso moderado del chatbot y entre 3.000 y 30.000 consultas al mes.

| Concepto | Quién lo paga | COP/mes | Nota |
|---|---|---|---|
| Servidor propio, energía e internet | Clínica | — | La clínica ya lo tiene o lo cubre |
| Alojamiento del chatbot (servicio externo) | Proyecto | 60.000–80.000 | Aproximadamente 1 GB de memoria. A medir antes de contratar |
| Modelo de lenguaje del chatbot | Proyecto | 12.000 / 36.000 / 104.000 | Para 3.000 / 10.000 / 30.000 consultas al mes |
| Dominio propio | Proyecto | 6.000 | Solo si la clínica no tiene uno (unos 72.000 al año) |
| Base de datos y acceso de usuarios | Clínica | — | Van en el servidor de la clínica; se elimina el servicio en la nube (antes ≈ 100.000 al mes) |
| WhatsApp Business | **Clínica** | — | Tarifa del proveedor y de Meta, según los mensajes enviados. No estimada |
| Correo y monitoreo | Proyecto | 0 | Con planes gratuitos |
| **Total que asume el proyecto** | | **≈ 80.000–190.000** | Escenario base (10.000 consultas): ≈ 110.000 |

**Frente a la versión 1** (≈ COP 300.000 en el escenario base, todo en la nube): el costo baja porque la plataforma y la base de datos pasan al servidor de la clínica. Ese ahorro no es gratuito: el servidor necesita más capacidad para alojar la base de datos y el acceso de usuarios (ver sección 6.2), y la clínica asume su administración y sus copias de seguridad.

**No incluidos:** el costo de la integración con el sistema de la clínica (puede incluir tarifas del proveedor), el mantenimiento del servidor, un eventual aumento de capacidad del servidor y las tarifas de WhatsApp.

---

## 8. Puntos que necesitamos confirmar con la clínica

| # | Tema | Situación | Propuesta del equipo | Decisión de la clínica |
|---|---|---|---|---|
| **P1** | **¿Los pacientes agendan por la web?** | La Propuesta (§3.3) incluye un portal de agendamiento en línea para pacientes. El requerimiento acordado dice que solo recepción o call center crean citas. | Mantener que solo el personal agenda. Agendar en línea exige validar la identidad del paciente, controlar el abuso y definir los cupos, y sería una fase aparte. | |
| **P2** | **¿Qué debe medir la gamificación?** | La plataforma mide el avance de inducción por uso real de cada función. La Propuesta (§3.4) habla de bienestar laboral: puntos, insignias, niveles, rachas y un panel para supervisores, sin métricas punitivas. | Dejar la inducción como base. Definir con la clínica qué logros y reconocimientos valora el personal, y construir esa capa después. | |
| **P3** | **¿Qué nivel de madurez se entrega?** | El Cronograma entrega un MVP experimental (TRL 3) en 16 semanas. La Propuesta habla de producción y un dossier TRL 7 en 4 a 6 meses. Al instalarse en el servidor de la clínica, el trabajo de despliegue y de soporte crece. | Acordar por escrito cuál rige y cuánto soporte incluye la instalación en el servidor de la clínica. | |
| **P4** | **¿Cómo se instalan la base de datos y el inicio de sesión en el servidor?** | La clínica confirmó que la base de datos va en su servidor. | **Decidido:** base de datos PostgreSQL y autenticación con Keycloak, ambos en el servidor de la clínica (NF-19 y NF-20). El panel de gamificación se actualizará desde la API, sin depender de un servicio externo. Falta confirmar que el servidor tenga la capacidad indicada en la sección 6.2. | Decidido |
| **P5** | **¿Qué debe hacer la conexión con el sistema de historias clínicas?** | No conocemos el sistema ni sus posibilidades de conexión (sección 2.7). | Que la clínica nos presente al proveedor del sistema y entregue la información de la sección 6.3. Con eso proponemos un alcance, un tiempo y un costo para la integración. Hasta entonces, no se compromete ninguna función de integración. | |
| **P6** | **¿Qué datos del paciente guarda la plataforma al agendar?** | Sin registro de pacientes, una cita igual necesita identificar a la persona y, para avisarle, su teléfono o correo. Sin acceso al sistema de la clínica, esos datos no tienen de dónde salir. | Guardar solo lo mínimo para cada cita: documento, nombre, teléfono y correo. Cuando exista la integración, tomar esos datos del sistema de la clínica. No se guarda ningún dato clínico. | Aplicado por el equipo el 9 de diciembre de 2026, pendiente de confirmar por la clínica: se guardan documento, nombres, apellidos, teléfono (obligatorio) y correo (opcional). No se piden EPS ni contacto de emergencia. Falta definir cómo se registra la autorización del paciente para el tratamiento de sus datos (Ley 1581) |
| **P7** | **¿Qué hace el rol médico y qué mide la inducción?** | El rol médico usaba la plataforma sobre todo para la historia clínica. Sin ella, le queda la agenda de citas. Las funciones de inducción de pacientes e historia clínica también desaparecen. | Mantener el rol médico solo con su agenda, y ajustar el tour y las funciones medidas para recepción, médico y administrador. La clínica confirma si el médico necesita algo más en la plataforma. | |
| **P8** | **¿El paciente puede responder a los mensajes de WhatsApp?** | Un aviso unidireccional es más simple. Permitir confirmar o cancelar respondiendo implica recibir mensajes y actualizar la cita automáticamente. | Empezar con avisos que no admiten respuesta, e indicar el teléfono de la clínica para cambios. Evaluar la respuesta como una mejora posterior. | |

---

## 9. Firma y validación

Con la firma de este documento, cada parte confirma que revisó los requerimientos de la sección 2 y 3, las decisiones de la sección 8 y el alcance de las secciones 4 y 5. Lo que no esté escrito en este documento queda fuera del alcance de esta fase.

| | Por Cárdenas Visión | Por Boyacoding UX |
|---|---|---|
| Nombre | | |
| Cargo | | |
| Firma | | |
| Fecha | | |
