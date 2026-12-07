const { query } = require('../config/dataconnect');
const { kcPost } = require('../config/keycloak');

// Respuesta común para login/refresh: tokens de Keycloak
const tokenResponse = async (res, kcRes, invalidMessage) => {
  const data = await kcRes.json();
  if (!kcRes.ok) {
    return res.status(401).json({
      success: false,
      message: data.error === 'invalid_grant' ? invalidMessage : 'Error de autenticación',
      error: data.error_description || data.error
    });
  }
  return res.status(200).json({
    success: true,
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    expires_in: data.expires_in
  });
};

// Login con usuario/contraseña contra Keycloak (password grant)
const login = async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Correo y contraseña son requeridos' });
    }
    return tokenResponse(res, await kcPost('token', {
      grant_type: 'password',
      username: email,
      password,
      scope: 'openid'
    }), 'Correo o contraseña incorrectos');
  } catch (error) {
    console.error('Error en login:', error);
    return res.status(502).json({ success: false, message: 'No se pudo contactar el servidor de autenticación' });
  }
};

// Renovar access token con el refresh token
const refresh = async (req, res) => {
  try {
    const { refresh_token } = req.body;
    if (!refresh_token) {
      return res.status(400).json({ success: false, message: 'refresh_token requerido' });
    }
    return tokenResponse(res, await kcPost('token', { grant_type: 'refresh_token', refresh_token }), 'Sesión expirada. Inicia sesión nuevamente.');
  } catch (error) {
    console.error('Error en refresh:', error);
    return res.status(502).json({ success: false, message: 'No se pudo contactar el servidor de autenticación' });
  }
};

// Cerrar la sesión en Keycloak (invalida el refresh token)
const logout = async (req, res) => {
  try {
    const { refresh_token } = req.body;
    if (refresh_token) {
      await kcPost('logout', { refresh_token });
    }
    return res.status(200).json({ success: true, message: 'Sesión cerrada' });
  } catch (error) {
    console.error('Error en logout:', error);
    return res.status(502).json({ success: false, message: 'No se pudo cerrar la sesión en Keycloak' });
  }
};

// Registrar empleado: solo datos de persona (sin credenciales)
const register = async (req, res) => {
  try {
    const uid = req.user.uid;

    const {
      tipo_documento,
      numero_documento,
      nombres,
      apellidos,
      fecha_nacimiento,
      telefono,
      direccion
    } = req.body;


    // Validar campos requeridos
    if (!tipo_documento || !numero_documento || !nombres || !apellidos || !telefono) {
      return res.status(400).json({
        success: false,
        message: 'Campos requeridos: tipo_documento, numero_documento, nombres, apellidos, telefono'
      });
    }

    // Verificar que el numero_documento no exista ya
    const checkDoc = await query(
      'SELECT id_persona FROM personas WHERE tipo_documento = $1 AND numero_documento = $2',
      [tipo_documento, numero_documento]
    );

    if (checkDoc.rows.length > 0) {
      return res.status(409).json({
        success: false,
        message: 'El número de documento ya está registrado'
      });
    }

    // Crear la persona (correo se guarda como NULL)
    const personaResult = await query(
      `INSERT INTO personas (
        uid, tipo_documento, numero_documento, nombres, apellidos,
        fecha_nacimiento, telefono, direccion
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING id_persona, tipo_documento, numero_documento, nombres, apellidos, fecha_nacimiento, telefono, direccion`,
      [
        uid,
        tipo_documento,
        numero_documento,
        nombres,
        apellidos,
        fecha_nacimiento || null,
        telefono,
        direccion || null
      ]
    );

    const persona = personaResult.rows[0];

    return res.status(201).json({
      success: true,
      message: 'Empleado registrado exitosamente',
      data: {
        persona
      }
    });
  } catch (error) {
    console.error('Error en registro de empleado:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Error al registrar empleado',
      error: error.message
    });
  }
};

// Obtener perfil del usuario autenticado
const getProfile = async (req, res) => {
  try {
    // Buscar empleado por el ID de usuario de Keycloak (sub del token)
    const empleadoResult = await query(
      `SELECT
        e.id_empleado, e.auth_uid, e.activo, e.primer_login,
        p.id_persona, p.nombres, p.apellidos, p.correo, p.telefono,
        p.numero_documento, p.tipo_documento, p.direccion, p.fecha_nacimiento,
        r.nombre as rol_nombre, r.descripcion as rol_descripcion
      FROM empleados e
      INNER JOIN personas p ON e.id_persona = p.id_persona
      INNER JOIN roles r ON e.id_rol = r.id_rol
      WHERE e.auth_uid = $1 AND e.activo = true`,
      [req.user.uid]
    );

    if (empleadoResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Usuario no encontrado'
      });
    }

    const userData = empleadoResult.rows[0];

    res.status(200).json({
      success: true,
      user: {
        id_empleado: userData.id_empleado,
        rol: userData.rol_nombre,
        rol_descripcion: userData.rol_descripcion,
        auth_uid: userData.auth_uid,
        activo: userData.activo,
        primer_login: userData.primer_login,
        persona: {
          id_persona: userData.id_persona,
          nombres: userData.nombres,
          apellidos: userData.apellidos,
          correo: userData.correo,
          telefono: userData.telefono,
          numero_documento: userData.numero_documento,
          tipo_documento: userData.tipo_documento,
          direccion: userData.direccion,
          fecha_nacimiento: userData.fecha_nacimiento
        }
      }
    });
  } catch (error) {
    console.error('Error al obtener perfil:', error);
    res.status(500).json({
      success: false,
      message: 'Error al obtener perfil',
      error: error.message
    });
  }
};

// Obtener solo el UID del usuario autenticado
const getUID = async (req, res) => {
  try {
    const checkUID = await query(
      'SELECT 1 FROM empleados WHERE auth_uid = $1 AND activo = true',
      [req.user.uid]
    );

    if (checkUID.rows.length > 0) {
      return res.status(200).json({
        code: 200,
        success: true,
        message: 'UID encontrado'
      });
    }

    return res.status(404).json({
      code: 404,
      success: false,
      message: 'UID no registrado en personas'
    });
    
  } catch (error) {
    console.error('Error al obtener UID:', error);
    res.status(500).json({
      code: 500,
      success: false,
      message: 'Error al obtener UID',
      error: error.message
    });
  }
};

module.exports = {
  login,
  refresh,
  logout,
  register,
  getProfile,
  getUID
};