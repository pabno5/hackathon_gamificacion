const test = require('node:test');
const assert = require('node:assert');
const PacientesService = require('./pacientes.service');

// Regla del equipo (2026-12-09): el número de documento es único sin importar el
// tipo. En Colombia la TI y la CC de una persona comparten número.
function repoFalso(personas) {
  return {
    async findByDocumento(numero) { return personas.find((p) => p.numero_documento === numero) || null; },
    async findById(id) { return personas.find((p) => p.id_persona === id) || null; },
    async correoExiste() { return false; },
    async create(datos) { const p = { id_persona: `p${personas.length + 1}`, ...datos }; personas.push(p); return p; },
    async update(id, datos) { const p = personas.find((x) => x.id_persona === id); Object.assign(p, datos); return p; },
  };
}

const TI = { id_persona: 'p1', tipo_documento: 'TI', numero_documento: '1002003004', nombres: 'Ana' };

test('crear rechaza un número ya registrado aunque el tipo sea otro', async () => {
  const svc = new PacientesService(repoFalso([{ ...TI }]));
  await assert.rejects(
    svc.crear({ tipo_documento: 'CC', numero_documento: '1002003004', nombres: 'Ana', apellidos: 'X' }),
    (e) => e.statusCode === 409
  );
});

test('buscar por número encuentra a la persona sin importar el tipo', async () => {
  const svc = new PacientesService(repoFalso([{ ...TI }]));
  assert.strictEqual((await svc.buscarPorDocumento('1002003004')).id_persona, 'p1');
  await assert.rejects(svc.buscarPorDocumento('999999999'), (e) => e.statusCode === 404);
});

test('al cumplir 18 años se cambia el tipo de TI a CC sin cambiar el número', async () => {
  const svc = new PacientesService(repoFalso([{ ...TI }]));
  const p = await svc.actualizar('p1', { tipo_documento: 'CC' });
  assert.strictEqual(p.tipo_documento, 'CC');
  assert.strictEqual(p.numero_documento, '1002003004');
});
