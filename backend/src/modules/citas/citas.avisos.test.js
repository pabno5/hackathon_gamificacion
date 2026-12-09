const test = require('node:test');
const assert = require('node:assert');
const { EventEmitter } = require('node:events');
const { construirAviso, debeAvisarCambio, fechaLarga, horaLegible } = require('./citas.avisos');
const { registerAvisosListeners } = require('../../infrastructure/avisosListeners');

const CITA = {
  id_cita: 'c1',
  id_medico: 'm1',
  id_sede: 's1',
  fecha_cita: '2026-12-10',
  hora_inicio: '09:00:00',
  hora_fin: '09:30:00',
  estado: 'pendiente',
  canal: 'presencial',
  motivo: 'Dolor ocular fuerte',
  motivo_cancelacion: null,
  paciente: {
    nombres: 'Ana', apellidos: 'Pérez', correo: 'ana@example.com',
    numero_documento: '999000111', telefono: '3000000000',
  },
  medico: { nombres: 'Luis', apellidos: 'Gómez' },
  sede: { nombre: 'Sede Principal' },
  especialidad: { nombre: 'Optometría' },
};

/** Bus de prueba con la misma interfaz onSafe del EventBus real. */
function crearBus() {
  const bus = new EventEmitter();
  const pendientes = [];
  bus.onSafe = (evento, handler) => bus.on(evento, (...args) => {
    pendientes.push(Promise.resolve().then(() => handler(...args)).catch(() => {}));
  });
  bus.esperar = () => Promise.all(pendientes);
  return bus;
}

test('fechaLarga y horaLegible formatean en español sin correr el día', () => {
  assert.strictEqual(fechaLarga('2026-12-10'), 'jueves, 10 de diciembre de 2026');
  assert.strictEqual(horaLegible('09:00:00'), '9:00 a. m.');
  assert.strictEqual(horaLegible('12:30'), '12:30 p. m.');
  assert.strictEqual(horaLegible('00:15'), '12:15 a. m.');
  assert.strictEqual(horaLegible('16:30:00'), '4:30 p. m.');
});

test('construirAviso arma el correo de cita creada con los datos de la cita', () => {
  const m = construirAviso('creada', CITA);
  assert.strictEqual(m.to, 'ana@example.com');
  assert.match(m.subject, /Su cita fue agendada/);
  for (const parte of ['Ana Pérez', '10 de diciembre de 2026', '9:00 a. m.', 'Dr(a). Luis Gómez', 'Optometría', 'Sede Principal', 'Presencial']) {
    assert.ok(m.text.includes(parte), `falta "${parte}" en el texto`);
  }
  assert.match(m.html, /Sede Principal/);
});

test('construirAviso no incluye el motivo, el motivo de cancelación ni el documento', () => {
  const cancelada = { ...CITA, estado: 'cancelada', motivo_cancelacion: 'Paciente hospitalizado' };
  for (const tipo of ['creada', 'reprogramada', 'cancelada']) {
    const m = construirAviso(tipo, cancelada);
    for (const dato of ['Dolor ocular', 'hospitalizado', '999000111', '3000000000']) {
      assert.ok(!m.text.includes(dato) && !m.html.includes(dato), `${tipo}: no debe incluir "${dato}"`);
    }
  }
});

test('construirAviso devuelve null si el paciente no tiene correo', () => {
  assert.strictEqual(construirAviso('creada', { ...CITA, paciente: { ...CITA.paciente, correo: null } }), null);
});

test('construirAviso escapa el HTML de los nombres', () => {
  const m = construirAviso('creada', { ...CITA, paciente: { ...CITA.paciente, nombres: '<script>x</script>' } });
  assert.ok(!m.html.includes('<script>'));
  assert.ok(m.html.includes('&lt;script&gt;'));
});

test('construirAviso: cita telefónica y teléfono de la clínica', () => {
  const m = construirAviso('creada', { ...CITA, canal: 'telefonico' }, { telefonoClinica: '608 000 0000' });
  assert.match(m.text, /Telefónica: la clínica lo llamará/);
  assert.match(m.text, /608 000 0000/);
});

test('debeAvisarCambio: solo fecha, hora, médico o sede de una cita activa', () => {
  assert.strictEqual(debeAvisarCambio(CITA, { ...CITA, estado: 'confirmada' }), false);
  assert.strictEqual(debeAvisarCambio(CITA, { ...CITA, hora_inicio: '10:00:00' }), true);
  assert.strictEqual(debeAvisarCambio(CITA, { ...CITA, fecha_cita: '2026-12-11' }), true);
  assert.strictEqual(debeAvisarCambio(CITA, { ...CITA, id_medico: 'm2' }), true);
  assert.strictEqual(debeAvisarCambio(CITA, { ...CITA, id_sede: 's2' }), true);
  assert.strictEqual(debeAvisarCambio(CITA, { ...CITA, hora_inicio: '09:00' }), false);
  assert.strictEqual(debeAvisarCambio(CITA, { ...CITA, estado: 'no_asistio', hora_inicio: '10:00' }), false);
  assert.strictEqual(debeAvisarCambio({ ...CITA, estado: 'cancelada' }, CITA), true);
  assert.strictEqual(debeAvisarCambio(undefined, CITA), false);
});

test('listeners: envían el aviso de cada evento y omiten los cambios sin importancia', async () => {
  const bus = crearBus();
  const enviados = [];
  registerAvisosListeners({ bus, enviar: async (m) => { enviados.push(m.subject); return true; } });

  bus.emit('cita.created', { cita: CITA });
  bus.emit('cita.updated', { cita: { ...CITA, estado: 'confirmada' }, anterior: CITA });
  bus.emit('cita.updated', { cita: { ...CITA, hora_inicio: '11:00:00' }, anterior: CITA });
  bus.emit('cita.cancelada', { cita: { ...CITA, estado: 'cancelada' } });
  bus.emit('cita.created', { cita: { ...CITA, paciente: { ...CITA.paciente, correo: '' } } });
  await bus.esperar();

  assert.strictEqual(enviados.length, 3);
  assert.match(enviados[0], /agendada/);
  assert.match(enviados[1], /cambió/);
  assert.match(enviados[2], /cancelada/);
});

test('listeners: un fallo de envío no se propaga', async () => {
  const bus = crearBus();
  registerAvisosListeners({ bus, enviar: async () => { throw new Error('SMTP caído'); } });
  const errorOriginal = console.error;
  const errores = [];
  console.error = (...a) => errores.push(a.join(' '));
  try {
    bus.emit('cita.created', { cita: CITA });
    await bus.esperar();
  } finally {
    console.error = errorOriginal;
  }
  assert.ok(errores.some((e) => e.includes('SMTP caído')));
});
