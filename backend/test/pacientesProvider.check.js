// Check del proveedor HTTP de pacientes contra una API falsa local: node test/pacientesProvider.check.js
const http = require('http');
const assert = require('assert');
const { buscarHttp, mapear, normalizarNumero } = require('../services/pacientesProvider');

(async () => {
  assert.equal(normalizarNumero(' 1.234.567 '), '1234567');
  assert.equal(normalizarNumero('ab123'), 'AB123');
  assert.deepEqual(
    mapear({ data: { first: 'Ana', last: 'Ruiz' }, telefono: '300' }, { nombres: 'data.first', apellidos: 'data.last' }),
    { tipo_documento: null, numero_documento: null, nombres: 'Ana', apellidos: 'Ruiz', fecha_nacimiento: null, telefono: '300', correo: null, direccion: null }
  );

  let headers;
  const server = http.createServer((req, res) => {
    headers = req.headers;
    if (req.url === '/p/CC/123') return res.end(JSON.stringify({ data: { first: 'Ana', last: 'Ruiz' } }));
    if (req.url === '/p/CC/500') { res.statusCode = 500; return res.end(); }
    if (req.url === '/p/CC/lento') return setTimeout(() => res.end('{}'), 500);
    res.statusCode = 404; res.end();
  });
  await new Promise((r) => server.listen(0, r));

  const env = {
    PACIENTES_API_URL: `http://localhost:${server.address().port}/p/{tipo}/{numero}`,
    PACIENTES_API_AUTH: 'apikey',
    PACIENTES_API_TOKEN: 'secreto',
    PACIENTES_API_TIMEOUT_MS: '100',
    PACIENTES_API_MAP: '{"nombres":"data.first","apellidos":"data.last"}'
  };

  const ana = await buscarHttp('CC', '123', env);
  assert.equal(ana.nombres, 'Ana');
  assert.equal(ana.numero_documento, '123');
  assert.equal(headers['x-api-key'], 'secreto');

  assert.equal(await buscarHttp('CC', '999', env), null);
  await assert.rejects(buscarHttp('CC', '500', env), /500/);
  await assert.rejects(buscarHttp('CC', 'lento', env));
  await buscarHttp('CC', '123', { ...env, PACIENTES_API_AUTH: 'bearer' });
  assert.equal(headers.authorization, 'Bearer secreto');

  console.log('pacientesProvider OK');
  server.close();
  process.exit(0); // el pool de pg queda abierto al importar dataconnect
})().catch((e) => { console.error(e); process.exit(1); });
