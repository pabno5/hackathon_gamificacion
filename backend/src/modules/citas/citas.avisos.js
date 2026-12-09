/**
 * Avisos por correo al paciente (NOT-03, parcial): cita agendada, reprogramada
 * o cancelada. Funciones puras: arman el mensaje y deciden si corresponde
 * avisar; el envío lo hace infrastructure/correo.js.
 *
 * Privacidad (Ley 1581): el correo no incluye el motivo de la cita, el motivo
 * de cancelación ni el documento del paciente. Solo lo necesario para que el
 * paciente sepa cuándo y dónde lo atienden.
 */

const CLINICA = 'Clínica Cárdenas Visión';

// Estados en los que la cita no ocupa agenda (igual que en citas.service).
const ESTADOS_SIN_AGENDA = ['cancelada', 'no_asistio'];

const hhmm = (hora) => String(hora ?? '').slice(0, 5);

/** 'YYYY-MM-DD' → 'jueves 10 de diciembre de 2026' (sin corrimientos de zona). */
function fechaLarga(fecha) {
  const d = new Date(`${String(fecha).slice(0, 10)}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return String(fecha);
  return new Intl.DateTimeFormat('es-CO', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC',
  }).format(d);
}

/** 'HH:MM[:SS]' → '9:00 a. m.' / '2:30 p. m.' */
function horaLegible(hora) {
  const [h, m] = hhmm(hora).split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return String(hora);
  const sufijo = h < 12 ? 'a. m.' : 'p. m.';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${sufijo}`;
}

const escaparHtml = (s) => String(s ?? '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

/**
 * ¿Un cambio de la cita merece aviso? Solo si sigue activa y cambió algo que
 * el paciente necesita saber: fecha, hora, médico o sede. Los cambios de
 * estado (confirmada, completada…) no se avisan.
 */
function debeAvisarCambio(anterior, actual) {
  if (!anterior || !actual) return false;
  if (ESTADOS_SIN_AGENDA.includes(actual.estado)) return false;
  // Una cita cancelada que vuelve a quedar activa se avisa como reprogramada.
  if (ESTADOS_SIN_AGENDA.includes(anterior.estado)) return true;
  return String(anterior.fecha_cita).slice(0, 10) !== String(actual.fecha_cita).slice(0, 10)
    || hhmm(anterior.hora_inicio) !== hhmm(actual.hora_inicio)
    || anterior.id_medico !== actual.id_medico
    || anterior.id_sede !== actual.id_sede;
}

const TITULOS = {
  creada: { asunto: 'Su cita fue agendada', intro: 'Le confirmamos que su cita quedó agendada.' },
  reprogramada: { asunto: 'Su cita cambió', intro: 'Su cita fue reprogramada. Estos son los nuevos datos.' },
  cancelada: { asunto: 'Su cita fue cancelada', intro: 'Le informamos que la siguiente cita fue cancelada.' },
};

/**
 * Arma el correo para un tipo de aviso ('creada' | 'reprogramada' | 'cancelada').
 * Devuelve null si el paciente no tiene correo.
 */
function construirAviso(tipo, cita, { telefonoClinica } = {}) {
  const titulo = TITULOS[tipo];
  if (!titulo) throw new Error(`Tipo de aviso desconocido: ${tipo}`);
  const correo = cita?.paciente?.correo;
  if (!correo) return null;

  const nombre = [cita.paciente.nombres, cita.paciente.apellidos].filter(Boolean).join(' ');
  const medico = [cita.medico?.nombres, cita.medico?.apellidos].filter(Boolean).join(' ');
  const filas = [
    ['Fecha', fechaLarga(cita.fecha_cita)],
    ['Hora', horaLegible(cita.hora_inicio)],
    medico && ['Especialista', `Dr(a). ${medico}`],
    cita.especialidad?.nombre && ['Especialidad', cita.especialidad.nombre],
    cita.sede?.nombre && ['Sede', cita.sede.nombre],
    ['Modalidad', cita.canal === 'telefonico' ? 'Telefónica: la clínica lo llamará' : 'Presencial'],
  ].filter(Boolean);

  const contacto = telefonoClinica
    ? `Para cambios o cancelaciones, comuníquese con la clínica al ${telefonoClinica}.`
    : 'Para cambios o cancelaciones, comuníquese con la clínica.';
  const pie = 'Este es un mensaje automático; por favor no lo responda.';

  const text = [
    `Hola, ${nombre}:`,
    '',
    titulo.intro,
    '',
    ...filas.map(([k, v]) => `${k}: ${v}`),
    '',
    contacto,
    '',
    `${CLINICA}`,
    pie,
  ].join('\n');

  const html = `<!DOCTYPE html>
<html lang="es"><body style="font-family:Arial,Helvetica,sans-serif;color:#1f2937;line-height:1.5;margin:0;padding:24px;background:#f9fafb">
<div style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:12px;padding:24px;border:1px solid #e5e7eb">
<h2 style="margin:0 0 16px;color:#0e7490">${escaparHtml(titulo.asunto)}</h2>
<p>Hola, ${escaparHtml(nombre)}:</p>
<p>${escaparHtml(titulo.intro)}</p>
<table style="border-collapse:collapse;margin:16px 0">
${filas.map(([k, v]) => `<tr><td style="padding:4px 16px 4px 0;color:#6b7280">${escaparHtml(k)}</td><td style="padding:4px 0"><strong>${escaparHtml(v)}</strong></td></tr>`).join('\n')}
</table>
<p>${escaparHtml(contacto)}</p>
<p style="margin-top:24px">${CLINICA}</p>
<p style="font-size:12px;color:#9ca3af">${escaparHtml(pie)}</p>
</div></body></html>`;

  return { to: correo, subject: `${titulo.asunto} — ${CLINICA}`, text, html };
}

module.exports = { construirAviso, debeAvisarCambio, fechaLarga, horaLegible };
