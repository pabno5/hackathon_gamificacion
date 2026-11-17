require('dotenv').config();

const ISSUER = `${process.env.KEYCLOAK_URL}/realms/${process.env.KEYCLOAK_REALM}`;
const OIDC = `${ISSUER}/protocol/openid-connect`;
const CLIENT_ID = process.env.KEYCLOAK_CLIENT_ID;

// POST a un endpoint OIDC de Keycloak (token, logout) con las credenciales del client
const kcPost = (endpoint, params) => {
  const body = new URLSearchParams({ client_id: CLIENT_ID, ...params });
  if (process.env.KEYCLOAK_CLIENT_SECRET) {
    body.set('client_secret', process.env.KEYCLOAK_CLIENT_SECRET);
  }
  return fetch(`${OIDC}/${endpoint}`, { method: 'POST', body });
};

module.exports = { ISSUER, OIDC, CLIENT_ID, kcPost };
