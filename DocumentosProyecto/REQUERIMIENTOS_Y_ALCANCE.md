# Requerimientos y Alcance — Plataforma Cárdenas Visión

**Grupo:** Boyacoding UX · **Cliente:** Cárdenas Visión
**Fecha:** 16 de noviembre de 2026
**Propósito:** validar con la clínica si estos son los requerimientos que necesita. Corresponde al insumo para *Requerimientos v1* (Hito 1, 20 de noviembre).

**Fuentes:** Propuesta Técnica (marzo 2026), Cronograma de Actividades (16 semanas), documentos de diseño del proyecto (PRD y esquema de datos) y la plataforma construida hasta la fecha.

---

## Cómo validar este documento

1. Revise cada requerimiento de las secciones 1 y 2. Marque en la columna **Validación** una de estas opciones: **Sí** (es correcto), **No** (no lo necesitamos) o **Ajustar** (necesita cambios; escriba cuáles).
2. Revise la sección 3 (lo que **no** se incluye) y la sección 4 (lo que se **prepara pero no se entrega**), y confirme que no necesita nada de allí en esta fase.
3. Responda los puntos de la sección 6. Son los lugares donde los documentos previos se contradicen y necesitamos su decisión.
4. Indique si falta algún requerimiento que necesite.

---

## 1. Requerimientos funcionales

### 1.1 Página pública

| ID | Requerimiento | Detalle | Validación |
|---|---|---|---|
| LP-01 | Información de servicios, especialidades y EPS | | |
| LP-02 | Datos de contacto (teléfono, dirección, horarios) | Sin agendamiento web (ver punto P1) | |
| LP-03 | Chatbot disponible 24/7 | Responde con base en los documentos de la clínica | |
| LP-04 | Acceso al portal del personal | | |
| LP-05 | Alto contraste y accesibilidad | Incluye revisión según las pautas WCAG | |

### 1.2 Acceso y seguridad de usuarios

| ID | Requerimiento | Detalle | Validación |
|---|---|---|---|
| AU-01 | Ingreso con correo y contraseña | | |
| AU-02 | Sesión persistente y cierre de sesión | | |
| AU-03 | Recuperar contraseña por correo | | |
| AU-04 | Detectar el primer ingreso y activar el tour guiado | | |
| AU-05 | Roles y permisos: recepción, médico y administrador | Cada rol ve solo sus pantallas y sus datos | |
| AU-06 | Completar el perfil en el primer acceso | | |
| AU-07 | Autenticación en dos pasos (MFA) para el personal | | |

### 1.3 Pacientes

| ID | Requerimiento | Detalle | Validación |
|---|---|---|---|
| PAC-01 | Registrar paciente | Tipo y número de documento, nombres, apellidos, fecha de nacimiento, teléfono, correo y dirección | |
| PAC-02 | Buscar paciente por número de documento | | |
| PAC-03 | Ver la ficha completa del paciente | | |
| PAC-04 | Editar los datos del paciente | | |
| PAC-05 | Listado con paginación y filtros | | |
| PAC-06 | Registrar la autorización de tratamiento de datos (Habeas Data) | Necesario antes de usar datos reales | |

### 1.4 Historia clínica

| ID | Requerimiento | Detalle | Validación |
|---|---|---|---|
| HC-01 | Crear historia clínica vinculada a un paciente | | |
| HC-02 | Campos clínicos completos | Motivo de consulta, antecedentes, examen físico, agudeza visual, fondo de ojo, diagnóstico, plan de manejo y evolución | |
| HC-03 | Varias historias por paciente | Una por cada consulta | |
| HC-04 | Solo médico y administrador editan diagnóstico y plan de manejo | | |
| HC-05 | Recepción solo ve identificación y motivo de consulta | | |
| HC-06 | Exportar la historia clínica a PDF | | |

> **Aclaración.** Este módulo es un registro propio y simplificado de la plataforma. No es una integración con un sistema de Historia Clínica Electrónica (HCE) externo, que queda fuera del alcance (sección 3).

### 1.5 Agendamiento de citas

| ID | Requerimiento | Detalle | Validación |
|---|---|---|---|
| CIT-01 | Crear cita | Paciente, médico, especialidad, fecha, hora, sede y motivo | |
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
| CIT-11 | Recordatorios y confirmaciones automáticas por correo | | |

### 1.6 Administración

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

### 1.7 Gamificación

| ID | Requerimiento | Detalle | Validación |
|---|---|---|---|
| GAM-01 | Tour automático al primer ingreso, que el empleado no puede saltar | | |
| GAM-02 | Avance según el uso real de cada función | 22 funciones medidas, repartidas por rol | |
| GAM-03 | Barra de progreso visible para el empleado | | |
| GAM-04 | El progreso se guarda en la base de datos | | |
| GAM-05 | El administrador ve el avance de todos en tiempo real | | |
| GAM-06 | Aviso al empleado al llegar al 100% | | |
| GAM-07 | El administrador puede reiniciar el tour de un empleado | | |
| GAM-08 | Puntos, insignias, niveles, rachas y tablero de logros | Ver punto P2 | |
| GAM-09 | Panel de bienestar laboral para supervisores | Ver punto P2 | |

### 1.8 Chatbot

| ID | Requerimiento | Detalle | Validación |
|---|---|---|---|
| BOT-01 | Disponible solo en la página pública, no en el portal del personal | | |
| BOT-02 | Responde con base en los PDF de la clínica | Protocolos, servicios y EPS | |
| BOT-03 | Responde sobre servicios, horarios, EPS y cómo agendar | | |
| BOT-04 | Redirige al contacto de la clínica si no sabe responder | | |
| BOT-05 | La clínica actualiza la base de conocimiento sin ayuda técnica | Subir y eliminar PDF desde el panel del administrador | |
| BOT-06 | Aviso legal visible | "Apoyo administrativo, no reemplaza el criterio médico" | |
| BOT-07 | Registro de conversaciones y de preguntas sin respuesta | Sirve para mejorar la base de conocimiento | |

---

## 2. Requerimientos no funcionales

| ID | Requerimiento | Detalle | Validación |
|---|---|---|---|
| NF-01 | Autenticación obligatoria y control de acceso por rol | | |
| NF-02 | Seguridad de la base de datos por rol | | |
| NF-03 | Auditoría de las acciones críticas | | |
| NF-04 | Protección contra abuso | Límite de peticiones y cabeceras seguras | |
| NF-05 | Soporte de varias sedes | | |
| NF-06 | Cifrado de las comunicaciones (HTTPS/TLS) | | |
| NF-07 | Despliegue en un servidor de pruebas en la nube | Ver punto P4 | |
| NF-08 | Pruebas de usabilidad con el personal de la clínica | Requieren consentimiento informado firmado | |
| NF-09 | Pruebas de carga | | |
| NF-10 | Auditoría de ciberseguridad y pruebas de intrusión básicas | | |
| NF-11 | Cumplimiento de Habeas Data (Ley 1581 de 2012) | Datos reales de pacientes solo después de la auditoría de seguridad | |
| NF-12 | Tiempo de carga inferior a 3 segundos en 4G | | |
| NF-13 | Disponibilidad del 99% en horario laboral | Lunes a sábado, de 7 a. m. a 7 p. m. | |
| NF-14 | Copias de seguridad y recuperación | | |
| NF-15 | Manual técnico, manual de usuario y capacitación al personal | | |

---

## 3. Fuera del alcance

Estos puntos **no** se incluyen en esta fase. Confirme que no los necesita ahora.

| Punto excluido | Detalle | Validación |
|---|---|---|
| Integración con un sistema de Historia Clínica Electrónica (HCE) o HIS externo | | |
| Facturación y cobros | | |
| Aplicación móvil nativa | La web funciona en el celular | |
| Telemedicina y videoconsulta | | |
| Laboratorios y exámenes | La interfaz solo muestra "próximamente" | |
| Autorización de citas con las EPS | | |
| Analítica avanzada o inteligencia de negocio (BI) | | |
| Notificaciones por WhatsApp y SMS | Los recordatorios se envían solo por correo. Se excluyen por presupuesto | |
| Chatbot en WhatsApp Business | Se excluye por presupuesto | |

---

## 4. Se preparará, pero no se entregará

Estos elementos **no** forman parte de la entrega. El equipo deja la plataforma lista para recibirlos, pero su configuración, pruebas y costos quedan para una fase posterior.

### 4.1 Agente de voz (recepcionista virtual)

| Elemento | Qué se prepara y qué no se entrega | Validación |
|---|---|---|
| Creación de citas telefónicas por un agente de voz | **Se prepara:** un punto de conexión seguro en la plataforma para que un agente externo cree citas. Busca o crea al paciente, evita choques de horario y sincroniza con Calendar. | |
| Configuración del agente de voz y del flujo de integración | **No se entrega:** el agente en Vapi y el flujo en n8n. | |
| Consulta de médicos, sedes y horarios libres por el agente | **No se entrega.** | |
| Entrenamiento del agente con los protocolos reales de la clínica | **No se entrega.** | |
| Tratamiento de datos en las llamadas | **No se entrega:** aviso al llamante y política de grabación. | |
| Panel de supervisión de las llamadas | **No se entrega:** métricas de llamadas para el personal. | |
| Telefonía y cuentas de terceros | **No se entrega:** la línea telefónica y las cuentas de Vapi y n8n, con sus costos. | |

---

## 5. Lo que necesitamos de la clínica

- **Un responsable funcional** que valide los requerimientos y asista a las sesiones.
- **Documentos y protocolos actualizados** para el chatbot. Su calidad define la calidad de las respuestas.
- **Acceso al Google Calendar de cada sede.**
- **Personal disponible** para las pruebas de usabilidad y la capacitación, con **consentimiento informado firmado**.
- **Datos reales de pacientes solo después de la auditoría de seguridad.** Hasta entonces se trabaja con datos sintéticos.
- **Cuentas y costos de terceros:** servidor, base de datos, modelo de lenguaje del chatbot y servicio de correo. Los costos mensuales estimados están en la Propuesta Técnica.

---

## 6. Puntos que necesitamos confirmar con la clínica

Los documentos previos se contradicen en estos puntos. Indique su decisión.

| # | Tema | Situación | Propuesta del equipo | Decisión de la clínica |
|---|---|---|---|---|
| **P1** | **¿Los pacientes agendan por la web?** | La Propuesta (§3.3) incluye un portal de agendamiento en línea para pacientes. El requerimiento acordado dice que solo recepción o call center crean citas. | Mantener que solo el personal agenda. Agendar en línea exige validar la identidad del paciente, controlar el abuso y definir los cupos, y sería una fase aparte. | |
| **P2** | **¿Qué debe medir la gamificación?** | La plataforma mide el avance de inducción por uso real de cada función. La Propuesta (§3.4) habla de bienestar laboral: puntos, insignias, niveles, rachas y un panel para supervisores, sin métricas punitivas. | Dejar la inducción como base. Definir con la clínica qué logros y reconocimientos valora el personal, y construir esa capa después. | |
| **P3** | **¿Qué nivel de madurez se entrega?** | El Cronograma entrega un MVP experimental (TRL 3) en 16 semanas. La Propuesta habla de producción y un dossier TRL 7 en 4 a 6 meses. | Acordar por escrito cuál rige. La producción real exige además pruebas de seguridad y de carga, y capacitación. | |
| **P4** | **¿Dónde se aloja la plataforma?** | La Propuesta presenta dos opciones de costo: nube (AWS o GCP) o servidor propio de la clínica con GPU. | Comenzar en la nube para el entorno de pruebas. Elegir el servidor propio solo si los datos no pueden salir de la clínica, porque implica una inversión en hardware y cambiar el modelo de lenguaje. | |
| **P5** | **Historia clínica propia o integración** | La Propuesta excluye la integración con una HCE. La plataforma incluye un registro clínico propio. | Confirmar que es un registro complementario y que la clínica lo revisará frente a la normativa colombiana de historia clínica antes de usarlo con pacientes reales. | |
