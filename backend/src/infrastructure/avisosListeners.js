/**
 * Listeners de EventBus que avisan al paciente por correo cuando su cita se
 * agenda, se reprograma o se cancela. Si el paciente no tiene correo o el envío
 * falla, no pasa nada más: la cita ya quedó guardada (los errores se registran).
 *
 * Las citas que el cron de Calendar cancela porque el evento se borró en Google
 * no pasan por aquí (se actualizan directo en la base) y no generan aviso.
 */
const defaultBus = require('../shared/events/eventBus');
const correo = require('./correo');
const { construirAviso, debeAvisarCambio } = require('../modules/citas/citas.avisos');

function registerAvisosListeners({
  bus = defaultBus,
  enviar = correo.enviar,
  telefonoClinica = process.env.CLINICA_TELEFONO || '',
} = {}) {
  async function avisar(tipo, cita) {
    const mensaje = construirAviso(tipo, cita, { telefonoClinica });
    if (!mensaje) return; // paciente sin correo
    try {
      const enviado = await enviar(mensaje);
      if (enviado) {
        console.log(`[Avisos] correo de cita ${tipo} enviado (cita ${cita.id_cita}, ${correo.enmascarar(mensaje.to)})`);
      }
    } catch (err) {
      console.error(`[Avisos] no se pudo enviar el correo de cita ${tipo} (cita ${cita.id_cita}):`, err.message);
    }
  }

  bus.onSafe('cita.created', ({ cita }) => avisar('creada', cita));
  bus.onSafe('cita.updated', ({ cita, anterior }) => (
    debeAvisarCambio(anterior, cita) ? avisar('reprogramada', cita) : undefined
  ));
  bus.onSafe('cita.cancelada', ({ cita }) => avisar('cancelada', cita));
}

module.exports = { registerAvisosListeners };
