const asyncHandler = require('../../shared/utils/asyncHandler');
const ApiResponse = require('../../shared/response/ApiResponse');
const { ValidationError } = require('../../shared/errors/AppError');

class AuthController {
  constructor(authService) {
    this.service = authService;
  }

  login = asyncHandler(async (req, res) => {
    const { email, password } = req.body || {};
    if (typeof email !== 'string' || typeof password !== 'string' || !email || !password) {
      throw new ValidationError('email y password son requeridos');
    }
    const result = await this.service.login(email, password);
    res.json(ApiResponse.success(result));
  });

  /** Primer ingreso: cambia la contraseña inicial y devuelve la sesión (como login). */
  cambiarPasswordInicial = asyncHandler(async (req, res) => {
    const { email, password, nueva } = req.body || {};
    if ([email, password, nueva].some((v) => typeof v !== 'string' || !v)) {
      throw new ValidationError('email, password y nueva son requeridos');
    }
    if (nueva.length < 8 || nueva.length > 72) {
      throw new ValidationError('La contraseña nueva debe tener entre 8 y 72 caracteres');
    }
    const result = await this.service.cambiarContrasenaInicial(email, password, nueva);
    res.json(ApiResponse.success(result, 'Contraseña actualizada'));
  });

  refresh = asyncHandler(async (req, res) => {
    const { refresh_token } = req.body || {};
    if (typeof refresh_token !== 'string' || !refresh_token) throw new ValidationError('refresh_token es requerido');
    res.json(ApiResponse.success(await this.service.refrescar(refresh_token)));
  });

  logout = asyncHandler(async (req, res) => {
    const { refresh_token } = req.body || {};
    if (typeof refresh_token === 'string' && refresh_token) await this.service.logout(refresh_token);
    res.json(ApiResponse.success({ cerrada: true }));
  });

  profile = asyncHandler(async (req, res) => {
    const perfil = await this.service.perfilPorAuthUid(req.user.auth_uid);
    res.json(ApiResponse.success(perfil));
  });

  /** Compat: endpoint legacy del frontend para chequear si el usuario está vinculado. */
  uid = asyncHandler(async (req, res) => {
    const existe = await this.service.existeAuthUid(req.user.auth_uid);
    if (existe) {
      return res.status(200).json({ code: 200, success: true, message: 'UID encontrado' });
    }
    return res.status(404).json({ code: 404, success: false, message: 'UID no registrado' });
  });

  /** Marca primer login como completado (al terminar el tour de gamificación). */
  marcarTourCompletado = asyncHandler(async (req, res) => {
    await this.service.marcarPrimerLoginCompletado(req.user.id_empleado);
    res.json(ApiResponse.success({ primer_login: false }));
  });

  /** Registro de persona del usuario autenticado (flujo primer login). */
  register = asyncHandler(async (req, res) => {
    const result = await this.service.registrarPersona(
      req.body, req.user.auth_uid, req.user.email
    );
    res.status(201).json(ApiResponse.success(result, 'Persona registrada'));
  });

  /** Solicitud de recuperación de contraseña. */
  recuperarPassword = asyncHandler(async (req, res) => {
    const { email, redirectTo } = req.body || {};
    if (typeof email !== 'string' || !email.trim()) throw new ValidationError('email es requerido');
    await this.service.solicitarReset(email, redirectTo);
    res.json(ApiResponse.success({ enviado: true }));
  });
}

module.exports = AuthController;
