# Manual de Usuario — Portal de Cárdenas Visión

**Grupo:** Boyacoding UX · **Cliente:** Cárdenas Visión
**Versión:** 2 (borrador) · **Fecha de creación:** 8 de diciembre de 2026 · **Última actualización:** 9 de diciembre de 2026

> **Estado de este manual.** Describe el portal publicado el 9 de diciembre de 2026 en `https://cardenasvision.duckdns.org`. Frente a la versión 1 de este manual cambia lo siguiente:
> - El inicio de sesión y la recuperación de contraseña ahora los gestiona **Keycloak**.
> - El módulo de **historia clínica** se eliminó: la clínica guarda esa información en su propio sistema.
> - El **médico** ahora puede agendar, cambiar y cancelar citas.
> - Agendar una cita se hace eligiendo entre los horarios realmente disponibles.
> - El registro de un paciente nuevo pide solo los datos necesarios para agendar y avisarle.
> - El paciente con correo recibe un aviso cuando su cita se agenda, cambia o se cancela.

---

## 1. Qué es el portal

El portal es la herramienta interna para el personal de la clínica. Sirve para:

- Agendar, consultar, cambiar y cancelar citas.
- Ver el calendario de citas de cada sede.
- Recibir la inducción guiada al empezar a usar el sistema.
- Administrar, si es administrador, el personal, los médicos, las especialidades, las sedes, los horarios y los reportes.

Los pacientes **no** tienen cuenta ni acceden al portal. La página pública de la clínica tiene un asistente virtual (el chatbot) que responde preguntas frecuentes.

### 1.1 Antes de empezar

- Necesita un **usuario y una contraseña** que le entregue el administrador de la clínica. Si no tiene uno, pídalo a quien administre el sistema.
- Use un computador o un celular con un navegador actualizado: Chrome, Edge, Firefox o Safari.
- El portal se abre en **https://cardenasvision.duckdns.org/portal**. El navegador muestra el candado de conexión segura.

### 1.2 Disponibilidad y copias de seguridad

- El portal está disponible todos los días, a toda hora.
- Algunas noches, hacia las **3:30 a. m.**, el servidor puede reiniciarse para instalar actualizaciones de seguridad. Durante unos minutos el portal no responde y luego vuelve solo.
- Todos los días a las **3:00 a. m.** se hace una copia de seguridad de la información del portal: citas, pacientes, personal, configuración, usuarios y documentos del chatbot. Si hiciera falta recuperar información, el administrador debe pedirlo al equipo de desarrollo indicando la fecha.

---

## 2. Ingreso al portal

1. Abra la página de la clínica y seleccione **Portal de Empleados**, o vaya a la dirección `/login`.
2. Escriba su **correo** y su **contraseña**.
3. Presione **Acceder**.

Mientras el sistema verifica sus datos, el botón muestra "Verificando...". Si todo está bien, entra al portal.

Mensajes posibles:

| Mensaje | Qué significa | Qué hacer |
|---|---|---|
| "Credenciales inválidas. Verifica tu correo y contraseña." | El correo o la contraseña no coinciden. Después de 5 intentos fallidos seguidos, la cuenta se bloquea unos minutos y el mensaje aparece aunque la contraseña sea correcta | Revise que no tenga mayúsculas activadas ni espacios. Si ya falló varias veces, espere unos minutos antes de intentar de nuevo o use **¿Olvidaste tu contraseña?** |
| "Tu usuario no está vinculado como empleado. Contacta al administrador." | Su cuenta existe, pero no está registrada como empleado | Comuníquese con el administrador |
| "Tu cuenta está desactivada. Contacta al administrador para reactivarla." | El administrador desactivó su cuenta | Comuníquese con el administrador |
| "Demasiados intentos de login. Espera unos minutos." | Hubo varios intentos fallidos seguidos | Espere unos minutos y vuelva a intentar |
| "No se pudo conectar con el servidor" | El portal no logra comunicarse con el sistema | Revise su conexión a internet; si persiste, avise al administrador |

### 2.1 Primer ingreso

La contraseña que le entrega el administrador es **temporal**. La primera vez que ingrese con ella, el portal le pide crear una propia:

1. Escriba su correo y la contraseña temporal, y presione **Acceder**.
2. Aparece el mensaje "Es tu primer ingreso". Escriba la **contraseña nueva** (mínimo 8 caracteres y distinta del correo) y repítala en **Confirma la contraseña**.
3. Presione **Guardar y entrar**. Entra al portal.

Desde ese momento la contraseña temporal deja de funcionar: use siempre la nueva. Si presiona **Volver al inicio de sesión** sin guardar, la próxima vez el portal se la vuelve a pedir.

### 2.2 Recuperar la contraseña

1. En la pantalla de ingreso, seleccione **¿Olvidaste tu contraseña?**
2. Escriba su correo y presione **Enviar enlace**.
3. El sistema responde siempre con el mismo mensaje, por seguridad. Si el correo está registrado, le llegará un enlace.
4. El enlace abre la página de cambio de contraseña del sistema de acceso. Escriba la nueva contraseña y confírmela.
5. Al terminar, vuelve a la pantalla de ingreso del portal. Ingrese con la nueva contraseña.

El enlace vence en una hora. Si vence, repita el proceso.

### 2.3 Sesión y cierre de sesión

- La sesión se renueva sola mientras usa el portal. Si deja de usarlo por mucho tiempo, el sistema le pedirá ingresar de nuevo.
- Al ingresar y al salir, el portal muestra un aviso breve en una esquina de la pantalla ("Sesión iniciada", "Sesión cerrada"). Los resultados de guardar, cambiar o cancelar citas también aparecen así.
- Para salir, presione **Cerrar sesión** en el encabezado del portal.

---

## 3. Qué ve cada rol

El menú del portal muestra solo las opciones que corresponden a su rol.

| Opción del menú | Recepcionista | Médico | Administrador |
|---|:---:|:---:|:---:|
| Inicio | ✔ | ✔ | ✔ |
| Dashboard (progreso del personal) | | | ✔ |
| Agenda (calendario) | ✔ | ✔ | ✔ |
| Citas (agendar y gestionar) | ✔ | ✔ | ✔ |
| Pacientes (búsqueda y datos de contacto) | ✔ | | ✔ |
| Administración | | | ✔ |

- **Recepcionista:** atiende pacientes, agenda y cancela citas, y consulta la agenda.
- **Médico:** consulta la agenda y agenda, cambia y cancela citas sin pasar por recepción.
- **Administrador:** tiene acceso a todo el portal.

---

## 4. Inicio y tour de bienvenida

### 4.1 Primer ingreso

La primera vez que ingresa, el portal inicia una **guía paso a paso** por las funciones de su rol. La guía **no se puede saltar**: debe recorrer cada paso. Al terminarla, su usuario queda marcado como recorrido.

### 4.2 Barra de progreso

En el encabezado del portal se muestra su **avance**: el porcentaje de funciones que ya usó. Cada función cuenta cuando la usa de verdad, no solo cuando la ve en la guía.

| Rol | Funciones que se miden |
|---|---|
| Recepcionista | 7: inicio, buscar paciente, registrar paciente, agendar cita presencial, agendar cita telefónica, ver el calendario y cancelar una cita |
| Médico | 2: inicio y revisar la agenda del día |
| Administrador | 7: inicio, dashboard de progreso, crear empleado, especialidades, médicos, auditoría y reportes |

Al llegar al 100% aparece un aviso de felicitación, una sola vez.

### 4.3 Pantalla de inicio

La pantalla de inicio es un panel con accesos directos según su rol. Desde ahí se llega a la agenda, a las citas y, si corresponde, a la administración.

---

## 5. Agenda (calendario)

La agenda muestra las citas en forma de calendario.

| Acción | Cómo |
|---|---|
| Cambiar la vista | Use los botones **Mes**, **Semana**, **Día** o **Agenda** |
| Ir a otra fecha | Use **Anterior**, **Siguiente** o **Hoy** |
| Ver una cita | Haga clic en la cita. Se abre el detalle |
| Crear una cita | Presione **+ Nueva Cita**, o haga clic en un espacio libre del calendario (ver sección 6) |

**Colores por estado:**

| Estado | Color |
|---|---|
| Pendiente | Amarillo |
| Confirmada | Verde |
| Cancelada | Rojo |
| Completada | Gris |

Las citas aparecen en el calendario de Google de cada sede, de forma automática. Si alguien borra una cita directamente en Google Calendar, la plataforma la marca como cancelada en un plazo de hasta 15 minutos. Las citas creadas directamente en Google Calendar **no** aparecen en la plataforma; todas las citas se crean desde el portal.

---

## 6. Citas

*Disponible para recepcionista, médico y administrador.*

### 6.1 Agendar una cita

Desde la opción **Citas** del menú:

1. **Tipo de usuario.** Elija si el paciente es nuevo (**Registrar usuario**) o si ya está registrado (**Usuario antiguo**).
2. **Identificación del paciente.**
   - **Usuario antiguo:** escriba su número de cédula. Si el paciente existe, el portal pasa a agendar la cita.
   - **Usuario nuevo:** complete el formulario con nombres, apellidos, tipo y número de documento y teléfono, que son obligatorios. El correo es opcional. La sede, la especialidad y el médico se eligen en el paso siguiente.
3. **Agendar cita médica.** El portal muestra solo los turnos que realmente están libres, según la jornada, el almuerzo y los bloqueos de cada médico y las citas ya agendadas:
   1. **Sede y especialidad:** elija la sede (obligatoria) y, si quiere, la especialidad. Con **Todas**, el portal muestra los médicos de cualquier especialidad.
   2. **Fechas disponibles:** elija el día, dentro de los próximos 14 días. Los días sin turnos libres aparecen como **Sin cupos**.
   3. **Horarios disponibles:** elija la hora.
   4. **Especialistas disponibles:** elija el médico que atiende en ese horario.
   5. **Motivo y canal:** escriba el motivo de la cita (obligatorio) y elija el canal: **Presencial** o **Telefónico**.
   6. Presione **Confirmar cita**.
4. El portal muestra **Cita agendada**, con el paciente, la fecha, la hora, el especialista, la sede y el motivo.

**Aviso al paciente por correo.** Si el paciente tiene correo registrado, recibe un correo de la clínica con la fecha, la hora, el especialista, la sede y la modalidad de la cita. También recibe un correo si la cita cambia de fecha, hora, médico o sede, o si se cancela. Por privacidad, el correo no incluye el motivo de la cita. Si el paciente no tiene correo, no recibe aviso: confírmele los datos por teléfono.

Si otra persona tomó ese turno mientras usted elegía, el sistema no guarda la cita y muestra **"El médico ya tiene una cita en ese horario"**. Elija otro turno.

### 6.2 Crear una cita desde el calendario

En **Agenda**, presione **+ Nueva Cita** o haga clic en un espacio libre. Complete el formulario:

| Campo | Obligatorio | Descripción |
|---|:---:|---|
| Paciente | Sí | Busque al paciente por su número de documento. Para elegir otro, use **Cambiar** |
| Médico | Sí | Solo aparecen los médicos activos |
| Sede | Sí | Lugar donde se atenderá la cita |
| Canal de agendamiento | Sí | Presencial (en la sede) o telefónico (por llamada) |
| Fecha | Sí | Día de la cita |
| Hora | Sí | Solo aparecen los turnos libres del médico ese día |
| Motivo | No | Breve descripción de la consulta |
| Estado | No | Por defecto, **Pendiente** |
| Observaciones | No | Notas internas |

Presione **Guardar**.

### 6.3 Estados de una cita

| Estado | Significado |
|---|---|
| Pendiente | Agendada, sin confirmar |
| Confirmada | El paciente confirmó |
| En atención | El paciente está siendo atendido |
| Completada | La atención terminó |
| Cancelada | Se canceló; requiere motivo |
| No asistió | El paciente no llegó |

### 6.4 Cambiar una cita

1. Haga clic en la cita en el calendario.
2. Cambie los campos que necesite (fecha, hora, médico, sede, motivo, observaciones o estado).
3. Presione **Guardar**.

Si cambia la fecha o la hora, el sistema verifica que el nuevo turno esté libre. Si cambia la fecha, la hora, el médico o la sede, el paciente con correo recibe un aviso con los nuevos datos.

### 6.5 Cancelar una cita

1. Haga clic en la cita y presione **Cancelar cita**. Si cambia el estado a **Cancelada** y presiona **Guardar**, el sistema también le pedirá el motivo.
2. Escriba el **motivo de la cancelación**. Es obligatorio y debe tener al menos 3 caracteres.
3. Confirme.

La cancelación queda registrada con el motivo y el evento se retira del calendario de Google de la sede. El paciente con correo recibe un aviso de la cancelación, que no incluye el motivo.

---

## 7. Pacientes

*Disponible para recepcionista y administrador.*

El portal guarda solo los datos del paciente que se necesitan para agendar y contactarlo: documento, nombres, apellidos, teléfono y, si lo tiene, correo. **No guarda información clínica** ni datos como la EPS: esa información está en el sistema propio de la clínica.

- **Buscar** un paciente por número de documento.
- **Listar** los pacientes, con paginación y búsqueda por nombre o documento.
- **Ver y editar** los datos del paciente.
- **Registrar** un paciente nuevo. El médico también puede registrarlo al agendar una cita.

---

## 8. Historia clínica

El módulo de historia clínica **se eliminó** del portal. La clínica registra y consulta las historias clínicas en su propio sistema. El portal no las guarda, no las muestra y no las exporta.

---

## 9. Chatbot de la página pública

Los visitantes de la página pública pueden preguntar al asistente virtual, **Cardenitas**, por servicios, EPS, horarios y cómo agendar. El botón **Agendar** de la página lleva a la sección del asistente.

- Responde con base en los documentos que la clínica carga en el sistema.
- Si no tiene información sobre la pregunta, indica que el visitante debe comunicarse directamente con la clínica.
- Como apoyo administrativo, **no reemplaza el criterio médico**. Este aviso aparece siempre debajo del cuadro de mensajes.
- Cada conexión puede hacer hasta **20 consultas por minuto**. Si supera el límite, el asistente le pide esperar un momento.
- No agenda citas ni consulta datos de pacientes.

> **Pendiente: integración con el modelo de lenguaje.** El asistente ya está publicado y tiene cargados los documentos de la clínica, pero todavía no está conectado al servicio que redacta las respuestas. Mientras se completa esa integración, Cardenitas responde a todas las preguntas con un mensaje de error que invita a reformular la pregunta o a comunicarse con la clínica.

### 9.1 Actualizar los documentos del chatbot (administrador)

En el **Dashboard**, en la sección de documentos del chatbot:

- **Subir un PDF:** seleccione el archivo. Solo se aceptan PDF de hasta 15 MB. El sistema lo procesa y lo incorpora al asistente; el proceso puede tardar varios minutos.
- **Eliminar un PDF:** use el botón de eliminar junto al documento. El sistema pide confirmación.

Los cambios se aplican a las siguientes consultas. Mantenga los documentos actualizados: las respuestas del asistente solo serán tan buenas como los documentos cargados.

---

## 10. Administración (solo administrador)

El menú **Administración** tiene siete pestañas.

### 10.1 Empleados

- **Crear empleado:** escriba tipo y número de documento, nombres, apellidos, correo, una contraseña inicial (mínimo 8 caracteres y distinta del correo), el rol y, opcionalmente, el teléfono. Comunique la contraseña al empleado por un canal seguro. Es temporal: el portal le pedirá cambiarla por una propia en su primer ingreso (sección 2.1), y después usted ya no la conoce.
- **Desactivar y reactivar:** un empleado desactivado no puede usar el portal, y si tenía una sesión abierta se cierra. Usted no puede desactivar su propia cuenta.
- **Reiniciar el recorrido:** vuelve a activar la guía de bienvenida para ese empleado.

Los roles disponibles son **recepcionista**, **médico** y **administrador**.

### 10.2 Especialidades

Crear y editar especialidades (por ejemplo, oftalmología, optometría). Una especialidad no se puede repetir.

### 10.3 Sedes

Crear y editar sedes, con su dirección, teléfono, ciudad y **el identificador de su calendario de Google**. Sin ese identificador, las citas de la sede no se sincronizan con Google Calendar.

### 10.4 Médicos

- **Registrar un médico:** seleccione un empleado con rol médico e indique su número de licencia. El número de licencia no puede repetirse.
- **Especialidades y sedes:** asigne las especialidades que atiende y las sedes donde trabaja. Un médico solo aparece en las citas de sus sedes asignadas.

### 10.5 Turnos

- **Jornada:** hora de inicio y de fin de la jornada, y duración de cada turno (entre 5 y 240 minutos). Aplica a todos los médicos.
- **Almuerzo:** hora de almuerzo de cada médico. En ese rango no hay turnos disponibles.
- **Bloqueos:** espacios en que un médico no atiende (reunión, capacitación, permiso). Se indica el día y el rango de horas.

### 10.6 Reportes

Cantidad de citas por estado, por canal (presencial o telefónico) y por sede, en un rango de fechas.

### 10.7 Auditoría

Registro de los cambios importantes del sistema: qué tabla cambió, qué acción se hizo (creación, modificación o eliminación), quién la hizo y cuándo. Sirve para revisar la actividad y responder preguntas sobre cambios en los datos.

### 10.8 Dashboard de progreso

Muestra para cada empleado su rol, el porcentaje de avance en la inducción y su última actividad. La tabla se actualiza sola cada 30 segundos mientras la página está abierta, y también al volver a ella desde otra pestaña.

---

## 11. Preguntas frecuentes

**¿Por qué no puedo ver una opción del menú?**
Cada rol ve solo sus opciones (sección 3). Si necesita acceso a otra función, pida al administrador que revise su rol.

**Guardé una cita y el sistema dice que el médico ya tiene una cita.**
Ese horario está ocupado. Elija otro turno disponible.

**Una cita aparece cancelada que no cancelé.**
Puede haberse borrado en el calendario de Google de la sede. Verifique con el administrador, que puede revisar el registro de auditoría.

**No recibo el correo para recuperar la contraseña.**
Revise la carpeta de spam. Si no llega, pida al administrador que verifique que su correo esté registrado y que el envío de correos del sistema de acceso esté configurado.

**El portal no abre o dice "No se pudo conectar con el servidor".**
Revise su conexión a internet y vuelva a intentar en unos minutos. Si es de madrugada, puede ser el reinicio de mantenimiento (sección 1.2). Si el problema sigue, avise al administrador: el equipo de desarrollo recibe una alerta automática cuando el portal deja de responder.

**¿Dónde consulto la historia clínica de un paciente?**
En el sistema propio de la clínica. El portal ya no maneja historias clínicas.

**El chatbot responde que no tiene información.**
Esa pregunta no está en los documentos cargados. Pida al administrador que agregue el documento correspondiente.

**El chatbot responde "Error al procesar la consulta" a todo.**
Falta la integración con el modelo de lenguaje (sección 9). No es un problema de los documentos ni de la pregunta.

---

## 12. Dónde pedir ayuda

Comuníquese con el administrador del sistema de la clínica. Para problemas técnicos que el administrador no pueda resolver, el equipo de desarrollo atiende según lo que se acuerde en el contrato de soporte.
