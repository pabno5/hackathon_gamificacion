// verificarToken contra un JWKS falso local (sin Keycloak real).
const test = require('node:test');
const assert = require('node:assert');
const http = require('node:http');
const { generateKeyPair, exportJWK, SignJWT } = require('jose');

test('verificarToken valida firma, emisor, client y expiración', async () => {
  const { publicKey, privateKey } = await generateKeyPair('RS256');
  const jwk = { ...(await exportJWK(publicKey)), kid: 'k1', alg: 'RS256' };
  const server = http.createServer((_req, res) => res.end(JSON.stringify({ keys: [jwk] })));
  await new Promise((r) => server.listen(0, r));

  process.env.KEYCLOAK_URL = `http://localhost:${server.address().port}`;
  process.env.KEYCLOAK_REALM = 'test';
  process.env.KEYCLOAK_CLIENT_ID = 'app';
  const { verificarToken } = require('./keycloak');
  const iss = `${process.env.KEYCLOAK_URL}/realms/test`;
  const firmar = (claims, { exp = '5m', issuer = iss } = {}) => new SignJWT(claims)
    .setProtectedHeader({ alg: 'RS256', kid: 'k1' }).setIssuer(issuer).setSubject('user-1')
    .setIssuedAt().setExpirationTime(exp).sign(privateKey);

  try {
    assert.equal((await verificarToken(await firmar({ azp: 'app' }))).sub, 'user-1');
    await assert.rejects(verificarToken(await firmar({ azp: 'otro' })), /otro client/);
    await assert.rejects(verificarToken(await firmar({ azp: 'app' }, { exp: '-1m' })));
    await assert.rejects(verificarToken(await firmar({ azp: 'app' }, { issuer: 'http://malo/realms/test' })));
    const ajeno = await generateKeyPair('RS256');
    const falso = await new SignJWT({ azp: 'app' }).setProtectedHeader({ alg: 'RS256', kid: 'k1' })
      .setIssuer(iss).setExpirationTime('5m').sign(ajeno.privateKey);
    await assert.rejects(verificarToken(falso));
  } finally {
    server.close();
  }
});

test('KEYCLOAK_ISSUER: exige el emisor público aunque se use la URL interna', async () => {
  const { publicKey, privateKey } = await generateKeyPair('RS256');
  const jwk = { ...(await exportJWK(publicKey)), kid: 'k2', alg: 'RS256' };
  const server = http.createServer((_req, res) => res.end(JSON.stringify({ keys: [jwk] })));
  await new Promise((r) => server.listen(0, r));
  delete require.cache[require.resolve('./keycloak')];
  process.env.KEYCLOAK_URL = `http://localhost:${server.address().port}`; // "interna"
  process.env.KEYCLOAK_REALM = 'test';
  process.env.KEYCLOAK_CLIENT_ID = 'app';
  process.env.KEYCLOAK_ISSUER = 'https://clinica.example/auth/realms/test'; // pública
  const { verificarToken } = require('./keycloak');
  const firmar = (issuer) => new SignJWT({ azp: 'app' }).setProtectedHeader({ alg: 'RS256', kid: 'k2' })
    .setIssuer(issuer).setSubject('user-2').setIssuedAt().setExpirationTime('5m').sign(privateKey);
  try {
    assert.equal((await verificarToken(await firmar(process.env.KEYCLOAK_ISSUER))).sub, 'user-2');
    await assert.rejects(verificarToken(await firmar(`${process.env.KEYCLOAK_URL}/realms/test`)));
  } finally {
    delete process.env.KEYCLOAK_ISSUER;
    server.close();
  }
});

test('crearUsuario traduce el rechazo de la política de contraseñas', async () => {
  const server = http.createServer((req, res) => {
    if (req.url.endsWith('/token')) return res.end(JSON.stringify({ access_token: 'x' }));
    res.statusCode = 400;
    res.end(JSON.stringify({ error: 'invalidPasswordNotUsernameMessage', error_description: 'Invalid password' }));
  });
  await new Promise((r) => server.listen(0, r));
  delete require.cache[require.resolve('./keycloak')];
  process.env.KEYCLOAK_URL = `http://localhost:${server.address().port}`;
  const { crearUsuario } = require('./keycloak');
  try {
    await assert.rejects(
      crearUsuario({ email: 'a@b.co', password: 'a@b.co', nombres: 'A', apellidos: 'B' }),
      (e) => e.politica === true && e.message === 'La contraseña no puede ser igual al correo'
    );
  } finally {
    server.close();
  }
});

test('login distingue la contraseña temporal y la cuenta deshabilitada', async () => {
  const respuestas = {
    temporal: [400, { error: 'invalid_grant', error_description: 'Account is not fully set up' }],
    deshabilitada: [400, { error: 'invalid_grant', error_description: 'Account disabled' }],
    errada: [401, { error: 'invalid_grant', error_description: 'Invalid user credentials' }],
  };
  const server = http.createServer((req, res) => {
    let cuerpo = '';
    req.on('data', (d) => { cuerpo += d; }).on('end', () => {
      const [status, json] = respuestas[new URLSearchParams(cuerpo).get('username')];
      res.statusCode = status;
      res.end(JSON.stringify(json));
    });
  });
  await new Promise((r) => server.listen(0, r));
  delete require.cache[require.resolve('./keycloak')];
  process.env.KEYCLOAK_URL = `http://localhost:${server.address().port}`;
  const { login, LoginRechazado } = require('./keycloak');
  try {
    await assert.rejects(login('temporal', 'x'), (e) => e instanceof LoginRechazado && e.motivo === 'cambio_requerido');
    await assert.rejects(login('deshabilitada', 'x'), (e) => e instanceof LoginRechazado && e.motivo === 'deshabilitado');
    assert.strictEqual(await login('errada', 'x'), null);
  } finally {
    server.close();
  }
});
