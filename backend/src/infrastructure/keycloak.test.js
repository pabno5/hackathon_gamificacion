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
