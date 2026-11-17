// Check del middleware de Keycloak con un JWKS falso local: node test/authMiddleware.check.js
const http = require('http');
const assert = require('assert');
const { generateKeyPair, exportJWK, SignJWT } = require('jose');

(async () => {
  const { publicKey, privateKey } = await generateKeyPair('RS256');
  const jwk = { ...(await exportJWK(publicKey)), kid: 'k1', alg: 'RS256' };
  const server = http.createServer((req, res) => res.end(JSON.stringify({ keys: [jwk] })));
  await new Promise((r) => server.listen(0, r));

  process.env.KEYCLOAK_URL = `http://localhost:${server.address().port}`;
  process.env.KEYCLOAK_REALM = 'test';
  process.env.KEYCLOAK_CLIENT_ID = 'app';
  const { verifyToken, verifyAdmin } = require('../utils/authMiddleware');
  const iss = `${process.env.KEYCLOAK_URL}/realms/test`;

  const sign = (claims, exp = '5m') => new SignJWT(claims).setProtectedHeader({ alg: 'RS256', kid: 'k1' })
    .setIssuer(iss).setSubject('user-1').setIssuedAt().setExpirationTime(exp).sign(privateKey);
  const run = (mw, token, user) => new Promise((resolve) => {
    const req = { cookies: {}, headers: { authorization: token && `Bearer ${token}` }, user };
    const res = { status: (code) => ({ json: () => resolve({ code, req }) }) };
    mw(req, res, () => resolve({ code: 'next', req }));
  });

  const ok = await run(verifyToken, await sign({ azp: 'app', realm_access: { roles: ['administrador'] } }));
  assert.equal(ok.code, 'next');
  assert.deepEqual(ok.req.user, { uid: 'user-1', roles: ['administrador'] });
  assert.equal((await run(verifyToken, await sign({ azp: 'otro' }))).code, 401);
  assert.equal((await run(verifyToken, await sign({ azp: 'app' }, '-1m'))).code, 401);
  assert.equal((await run(verifyToken, undefined)).code, 401);
  assert.equal((await run(verifyAdmin, null, ok.req.user)).code, 'next');
  assert.equal((await run(verifyAdmin, null, { uid: 'x', roles: ['empleado'] })).code, 403);

  console.log('authMiddleware OK');
  server.close();
})().catch((e) => { console.error(e); process.exit(1); });
