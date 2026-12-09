// Cliente mínimo de Keycloak: login (password grant), verificación de JWT y API de administración.
// Variables: KEYCLOAK_URL, KEYCLOAK_REALM, KEYCLOAK_CLIENT_ID (client público del frontend),
// KEYCLOAK_ADMIN_CLIENT_ID / KEYCLOAK_ADMIN_CLIENT_SECRET (client con service account y
// roles manage-users + view-users de realm-management).
// KEYCLOAK_ISSUER (opcional): emisor que se exige en los tokens. En producción la API
// llama a Keycloak por la red interna (KEYCLOAK_URL=http://keycloak:8080/auth) pero los
// tokens llevan la dirección pública (https://<dominio>/auth/realms/<realm>).
const { createRemoteJWKSet, jwtVerify } = require('jose');

const env = () => {
  const { KEYCLOAK_URL, KEYCLOAK_REALM, KEYCLOAK_CLIENT_ID } = process.env;
  if (!KEYCLOAK_URL || !KEYCLOAK_REALM || !KEYCLOAK_CLIENT_ID) {
    throw new Error('Faltan KEYCLOAK_URL, KEYCLOAK_REALM o KEYCLOAK_CLIENT_ID en el entorno');
  }
  const base = `${KEYCLOAK_URL}/realms/${KEYCLOAK_REALM}`;
  return {
    issuer: process.env.KEYCLOAK_ISSUER || base,
    oidc: `${base}/protocol/openid-connect`,
    admin: `${KEYCLOAK_URL}/admin/realms/${KEYCLOAK_REALM}`,
    clientId: KEYCLOAK_CLIENT_ID,
  };
};

// POST a un endpoint OIDC (token, logout) del client del frontend
const oidcPost = (endpoint, params) =>
  fetch(`${env().oidc}/${endpoint}`, { method: 'POST', body: new URLSearchParams({ client_id: env().clientId, ...params }) });

let jwks;
/** Verifica firma, expiración, emisor y client (azp). Devuelve el payload o lanza. */
async function verificarToken(token) {
  const { issuer, oidc, clientId } = env();
  jwks ??= createRemoteJWKSet(new URL(`${oidc}/certs`));
  const { payload } = await jwtVerify(token, jwks, { issuer });
  if (payload.azp !== clientId) throw new Error('Token emitido para otro client');
  return payload;
}

/** { access_token, refresh_token, expires_in } o null si las credenciales no son válidas. */
async function login(email, password) {
  const res = await oidcPost('token', { grant_type: 'password', username: email, password, scope: 'openid' });
  if (res.ok) return res.json();
  if (res.status === 400 || res.status === 401) return null;
  throw new Error(`Keycloak respondió ${res.status}`);
}

async function refrescar(refresh_token) {
  const res = await oidcPost('token', { grant_type: 'refresh_token', refresh_token });
  return res.ok ? res.json() : null;
}

const logout = (refresh_token) => oidcPost('logout', { refresh_token });

// ---- API de administración (service account) ----
async function adminFetch(path, options = {}) {
  const { oidc, admin } = env();
  const tokenRes = await fetch(`${oidc}/token`, {
    method: 'POST',
    body: new URLSearchParams({
      grant_type: 'client_credentials',
      client_id: process.env.KEYCLOAK_ADMIN_CLIENT_ID,
      client_secret: process.env.KEYCLOAK_ADMIN_CLIENT_SECRET || '',
    }),
  });
  if (!tokenRes.ok) throw new Error(`No se pudo autenticar el client de administración de Keycloak (${tokenRes.status})`);
  const { access_token } = await tokenRes.json();
  return fetch(`${admin}${path}`, {
    ...options,
    headers: { Authorization: `Bearer ${access_token}`, 'Content-Type': 'application/json', ...options.headers },
  });
}

// Rechazos de la política de contraseñas del realm (passwordPolicy), en español.
const POLITICA_CONTRASENA = {
  invalidPasswordMinLengthMessage: 'La contraseña es demasiado corta (mínimo 8 caracteres)',
  invalidPasswordNotUsernameMessage: 'La contraseña no puede ser igual al correo',
  invalidPasswordNotEmailMessage: 'La contraseña no puede ser igual al correo',
  invalidPasswordHistoryMessage: 'La contraseña no puede ser una de las usadas recientemente',
};

/** Crea un usuario habilitado con contraseña definitiva. Devuelve su id (sub). */
async function crearUsuario({ email, password, nombres, apellidos }) {
  const res = await adminFetch('/users', {
    method: 'POST',
    body: JSON.stringify({
      username: email, email, firstName: nombres, lastName: apellidos,
      enabled: true, emailVerified: true,
      credentials: [{ type: 'password', value: password, temporary: false }],
    }),
  });
  if (res.status === 409) {
    const err = new Error('El correo ya existe en Keycloak');
    err.status = 409;
    throw err;
  }
  if (!res.ok) {
    const cuerpo = await res.text();
    const politica = POLITICA_CONTRASENA[(cuerpo.match(/"error":"(invalidPassword\w+)"/) || [])[1]];
    if (politica) {
      const err = new Error(politica);
      err.status = 400;
      err.politica = true;
      throw err;
    }
    throw new Error(`Keycloak no creó el usuario (${res.status}): ${cuerpo}`);
  }
  return res.headers.get('location').split('/').pop();
}

async function eliminarUsuario(id) {
  await adminFetch(`/users/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

/** Envía el correo de "actualizar contraseña" de Keycloak. Requiere SMTP configurado en el realm. */
async function enviarCorreoReset(email, redirectUri) {
  const users = await (await adminFetch(`/users?exact=true&email=${encodeURIComponent(email)}`)).json();
  if (!users.length) return;
  const params = new URLSearchParams({ client_id: env().clientId, lifespan: '3600' });
  if (redirectUri) params.set('redirect_uri', redirectUri);
  const res = await adminFetch(`/users/${users[0].id}/execute-actions-email?${params}`, {
    method: 'PUT', body: JSON.stringify(['UPDATE_PASSWORD']),
  });
  if (!res.ok) throw new Error(`Keycloak no envió el correo (${res.status}): ${await res.text()}`);
}

module.exports = { verificarToken, login, refrescar, logout, crearUsuario, eliminarUsuario, enviarCorreoReset };
