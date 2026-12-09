const test = require('node:test');
const assert = require('node:assert');
const schema = require('./pacientes.schema');

const base = {
  tipo_documento: 'CC',
  numero_documento: '1234567',
  nombres: 'Ana',
  apellidos: 'Pérez',
};

test('crear acepta los campos opcionales en blanco ("") y los guarda como null (C1)', () => {
  const r = schema.crear.safeParse({
    ...base, fecha_nacimiento: '', telefono: '', telefono_emergencia: '  ', correo: '', direccion: '',
  });
  assert.strictEqual(r.success, true);
  assert.strictEqual(r.data.fecha_nacimiento, null);
  assert.strictEqual(r.data.telefono, null);
  assert.strictEqual(r.data.telefono_emergencia, null);
  assert.strictEqual(r.data.correo, null);
  assert.strictEqual(r.data.direccion, null);
});

test('crear acepta los opcionales ausentes', () => {
  assert.strictEqual(schema.crear.safeParse(base).success, true);
});

test('crear sigue rechazando valores con formato inválido', () => {
  assert.strictEqual(schema.crear.safeParse({ ...base, fecha_nacimiento: '31/12/1990' }).success, false);
  assert.strictEqual(schema.crear.safeParse({ ...base, correo: 'no-es-correo' }).success, false);
  assert.strictEqual(schema.crear.safeParse({ ...base, telefono: '123' }).success, false);
});

test('crear sigue exigiendo los obligatorios', () => {
  assert.strictEqual(schema.crear.safeParse({ ...base, nombres: '' }).success, false);
});

test('actualizar acepta texto vacío en opcionales', () => {
  const r = schema.actualizar.safeParse({ fecha_nacimiento: '', direccion: '' });
  assert.strictEqual(r.success, true);
  assert.strictEqual(r.data.fecha_nacimiento, null);
});
