const test = require('node:test');
const assert = require('node:assert');
const { setActor, queryAs, withActor, connectionStringFromEnv } = require('./db');

test('db expone helpers de auditoría', () => {
  assert.strictEqual(typeof setActor, 'function');
  assert.strictEqual(typeof queryAs, 'function');
  assert.strictEqual(typeof withActor, 'function');
});

test('setActor fija app.current_empleado con el uuid del actor', async () => {
  const calls = [];
  const fakeClient = { query: async (text, params) => { calls.push({ text, params }); } };

  await setActor(fakeClient, 'emp-123');

  assert.strictEqual(calls.length, 1);
  assert.match(calls[0].text, /set_config\('app\.current_empleado', \$1, true\)/);
  assert.deepStrictEqual(calls[0].params, ['emp-123']);
});

test('setActor manda cadena vacía cuando el actor es nulo (write de sistema)', async () => {
  const calls = [];
  const fakeClient = { query: async (text, params) => { calls.push({ text, params }); } };

  await setActor(fakeClient, null);
  await setActor(fakeClient, undefined);

  assert.deepStrictEqual(calls[0].params, ['']);
  assert.deepStrictEqual(calls[1].params, ['']);
});

test('TIMESTAMP sin zona se interpreta como UTC (no en la zona del servidor)', () => {
  const { parseTimestampUTC } = require('./db');
  const { types } = require('pg');
  // 23:48 guardado por NOW() en una sesión UTC = 18:48 en Bogotá
  assert.strictEqual(parseTimestampUTC('2026-12-08 23:48:10.123').toISOString(), '2026-12-08T23:48:10.123Z');
  assert.strictEqual(parseTimestampUTC(null), null);
  // el parser quedó registrado para el tipo TIMESTAMP
  assert.strictEqual(types.getTypeParser(types.builtins.TIMESTAMP)('2026-01-01 00:00:00').toISOString(), '2026-01-01T00:00:00.000Z');
});

test('connectionStringFromEnv usa DATABASE_URL y acepta el nombre anterior', () => {
  assert.strictEqual(connectionStringFromEnv({ DATABASE_URL: 'postgres://a' }), 'postgres://a');
  assert.strictEqual(connectionStringFromEnv({ SUPABASE_DATABASE_URL: 'postgres://b' }), 'postgres://b');
  assert.strictEqual(
    connectionStringFromEnv({ DATABASE_URL: 'postgres://a', SUPABASE_DATABASE_URL: 'postgres://b' }),
    'postgres://a'
  );
  assert.throws(() => connectionStringFromEnv({}), /DATABASE_URL no está definido/);
});
