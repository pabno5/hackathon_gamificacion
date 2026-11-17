const { createRemoteJWKSet, jwtVerify } = require('jose');
const { ISSUER, OIDC, CLIENT_ID } = require('../config/keycloak');

// Llaves públicas del realm (jose las cachea y las refresca solo)
const JWKS = createRemoteJWKSet(new URL(`${OIDC}/certs`));

// Middleware para verificar si el usuario está autenticado con Keycloak
const verifyToken = async (req, res, next) => {
  try {
    // Obtener el token de las cookies o del header Authorization
    let idToken = req.cookies.authToken;

    if (!idToken && req.headers.authorization?.startsWith('Bearer ')) {
      idToken = req.headers.authorization.substring(7);
    }

    if (!idToken) {
      return res.status(401).json({
        success: false,
        message: 'Acceso denegado. No se proporcionó token de autenticación.'
      });
    }

    // Verificar firma, expiración y emisor del token de Keycloak
    const { payload } = await jwtVerify(idToken, JWKS, { issuer: ISSUER });

    // El token debe haber sido emitido para nuestro client
    if (payload.azp !== CLIENT_ID) {
      throw new Error('Token emitido para otro client');
    }

    req.user = {
      uid: payload.sub,
      roles: payload.realm_access?.roles || []
    };

    next();
  } catch (error) {
    console.error('Error en verificación de token:', error.message);

    if (error.code === 'ERR_JWT_EXPIRED') {
      return res.status(401).json({
        success: false,
        message: 'Token expirado. Por favor, inicia sesión nuevamente.'
      });
    }

    return res.status(401).json({
      success: false,
      message: 'Token inválido.',
      error: error.message
    });
  }
};

// Middleware de rol: los roles vienen del token (realm roles de Keycloak)
const requireRole = (...roles) => (req, res, next) => {
  if (!req.user.roles.some((rol) => roles.includes(rol))) {
    return res.status(403).json({
      success: false,
      message: `Acceso denegado. Se requiere rol: ${roles.join(' o ')}.`
    });
  }
  next();
};

const verifyAdmin = requireRole('administrador');
const verifyAdminOrEmployee = requireRole('administrador', 'empleado');

module.exports = {
  verifyToken,
  verifyAdmin,
  verifyAdminOrEmployee
};
