const test = require('node:test');
const assert = require('node:assert');
const keycloak = require('../../infrastructure/keycloak');
const EmpleadosService = require('./empleados.service');

// Desactivar o reactivar debe dejar igual la base y Keycloak (Documento técnico §4.3).
function repoFalso() {
  const estado = { e1: { id_empleado: 'e1', auth_uid: 'kc-1', activo: true } };
  return {
    estado,
    async findById(id) { return estado[id] || null; },
    async setActivo(id, activo) { if (!estado[id]) return false; estado[id].activo = activo; return true; },
  };
}

test('desactivar deshabilita también el usuario en Keycloak', async (t) => {
  const llamadas = [];
  t.mock.method(keycloak, 'habilitarUsuario', async (id, habilitado) => { llamadas.push([id, habilitado]); return true; });
  const repo = repoFalso();
  await new EmpleadosService(repo).desactivar('e1', 'admin');
  assert.strictEqual(repo.estado.e1.activo, false);
  assert.deepStrictEqual(llamadas, [['kc-1', false]]);

  await new EmpleadosService(repo).reactivar('e1', 'admin');
  assert.strictEqual(repo.estado.e1.activo, true);
  assert.deepStrictEqual(llamadas[1], ['kc-1', true]);
});

test('si Keycloak falla, el cambio en la base se revierte', async (t) => {
  t.mock.method(keycloak, 'habilitarUsuario', async () => { throw new Error('Keycloak caído'); });
  const repo = repoFalso();
  await assert.rejects(new EmpleadosService(repo).desactivar('e1', 'admin'), (e) => e.statusCode === 502);
  assert.strictEqual(repo.estado.e1.activo, true);
});

test('un usuario que no existe en Keycloak no impide desactivar', async (t) => {
  t.mock.method(keycloak, 'habilitarUsuario', async () => false);
  t.mock.method(console, 'warn', () => {});
  const repo = repoFalso();
  await new EmpleadosService(repo).desactivar('e1', 'admin');
  assert.strictEqual(repo.estado.e1.activo, false);
});

test('no se puede desactivar la propia cuenta ni un empleado inexistente', async () => {
  const svc = new EmpleadosService(repoFalso());
  await assert.rejects(svc.desactivar('e1', 'e1'), (e) => e.statusCode === 400);
  await assert.rejects(svc.desactivar('nadie', 'admin'), (e) => e.statusCode === 404);
});
