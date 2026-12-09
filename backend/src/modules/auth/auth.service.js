const { getPool, queryAs } = require('../../infrastructure/db');
const keycloak = require('../../infrastructure/keycloak');
const {
  UnauthorizedError, NotFoundError, ForbiddenError, ValidationError,
} = require('../../shared/errors/AppError');
const { esUrlPermitida } = require('../../shared/utils/origins');

const pool = getPool();

class AuthService {
  /**
   * Login con email + password contra Keycloak. Devuelve los tokens + perfil del empleado.
   * Valida que el usuario esté vinculado a un empleado activo.
   */
  async login(email, password) {
    let tokens;
    try {
      tokens = await keycloak.login(email, password);
    } catch (e) {
      throw this.traducirRechazo(e);
    }
    // Mensaje genérico: no distinguir "correo no existe" de "contraseña incorrecta".
    if (!tokens) throw new UnauthorizedError('Credenciales inválidas');
    const { sub, email: correo } = await keycloak.verificarToken(tokens.access_token);

    let perfil;
    try {
      perfil = await this.perfilPorAuthUid(sub);
    } catch (e) {
      if (e instanceof NotFoundError) {
        throw new ForbiddenError('Usuario autenticado sin empleado vinculado', 'EMPLEADO_NO_VINCULADO');
      }
      throw e;
    }
    // Un empleado desactivado no recibe sesión (requireAuth también lo bloquea).
    if (!perfil.activo) throw new ForbiddenError('Empleado desactivado', 'EMPLEADO_DESACTIVADO');

    return { session: tokens, user: { id: sub, email: correo }, perfil };
  }

  /**
   * Rechazos de Keycloak por el estado de la cuenta → error para el cliente.
   * 'deshabilitado' lo da Keycloak aunque la contraseña sea incorrecta: revela
   * que el correo es de un empleado desactivado (aceptado para conservar el
   * mensaje claro de M4; el límite de intentos frena las pruebas masivas).
   */
  traducirRechazo(e) {
    if (!(e instanceof keycloak.LoginRechazado)) return e;
    if (e.motivo === 'cambio_requerido') {
      return new ForbiddenError('Debes cambiar tu contraseña inicial para continuar', 'CAMBIO_CONTRASENA_REQUERIDO');
    }
    return new ForbiddenError('Empleado desactivado', 'EMPLEADO_DESACTIVADO');
  }

  /**
   * Primer ingreso: cambia la contraseña inicial (temporal) por una definitiva y
   * devuelve la sesión, igual que login. Keycloak solo responde "cuenta sin
   * terminar de configurar" si la contraseña actual es correcta: eso la verifica.
   */
  async cambiarContrasenaInicial(email, actual, nueva) {
    if (actual === nueva) throw new ValidationError('La contraseña nueva debe ser distinta de la inicial');
    let tokens;
    try {
      tokens = await keycloak.login(email, actual);
    } catch (e) {
      if (!(e instanceof keycloak.LoginRechazado) || e.motivo !== 'cambio_requerido') throw this.traducirRechazo(e);
    }
    if (tokens === null) throw new UnauthorizedError('Credenciales inválidas');
    if (tokens) {
      await keycloak.logout(tokens.refresh_token).catch(() => {});
      throw new ValidationError('Tu cuenta no tiene un cambio de contraseña pendiente');
    }

    const id = await keycloak.buscarIdPorCorreo(email);
    let perfil;
    try {
      perfil = id && await this.perfilPorAuthUid(id);
    } catch (e) {
      if (!(e instanceof NotFoundError)) throw e;
    }
    if (!perfil) throw new ForbiddenError('Usuario autenticado sin empleado vinculado', 'EMPLEADO_NO_VINCULADO');
    if (!perfil.activo) throw new ForbiddenError('Empleado desactivado', 'EMPLEADO_DESACTIVADO');

    try {
      await keycloak.fijarContrasena(id, nueva);
    } catch (e) {
      if (e.politica) throw new ValidationError(e.message);
      throw e;
    }
    return this.login(email, nueva);
  }

  /** Renueva el access token. */
  async refrescar(refreshToken) {
    const tokens = await keycloak.refrescar(refreshToken);
    if (!tokens) throw new UnauthorizedError('Sesión expirada. Inicia sesión nuevamente.');
    return tokens;
  }

  /** Cierra la sesión en Keycloak (invalida el refresh token). */
  async logout(refreshToken) {
    await keycloak.logout(refreshToken);
  }

  async perfilPorAuthUid(authUid) {
    const sql = `
      SELECT
        e.id_empleado, e.id_persona, e.auth_uid, e.activo, e.primer_login,
        r.id_rol, r.nombre AS rol,
        p.nombres, p.apellidos, p.numero_documento, p.tipo_documento,
        p.correo, p.telefono, p.direccion, p.fecha_nacimiento
      FROM empleados e
      JOIN personas p ON e.id_persona = p.id_persona
      JOIN roles r    ON e.id_rol = r.id_rol
      WHERE e.auth_uid = $1
      LIMIT 1
    `;
    const { rows } = await pool.query(sql, [authUid]);
    if (rows.length === 0) throw new NotFoundError('Perfil');
    return rows[0];
  }

  /** Marca `primer_login = false` (idempotente). Actor = el propio empleado. */
  async marcarPrimerLoginCompletado(idEmpleado) {
    await queryAs(
      idEmpleado,
      'UPDATE empleados SET primer_login = FALSE WHERE id_empleado = $1',
      [idEmpleado]
    );
  }

  async existeAuthUid(authUid) {
    const { rows } = await pool.query(
      'SELECT 1 FROM empleados WHERE auth_uid = $1 LIMIT 1',
      [authUid]
    );
    return rows.length > 0;
  }

  /**
   * El alta de empleados es EXCLUSIVA del administrador (ADM-01 / PRD P-03).
   *
   * Este endpoint NO crea empleados ni asigna roles: hacerlo permitiría a
   * cualquier usuario de Keycloak auto-otorgarse rol recepcionista
   * (escalada de privilegios). Un empleado válido siempre es creado por el
   * admin con su persona vinculada, así que aquí solo devolvemos la persona
   * ya asociada. Si no existe empleado, se rechaza.
   */
  async registrarPersona(_datos, authUid) {
    const { rows } = await pool.query(
      'SELECT id_persona FROM empleados WHERE auth_uid = $1 LIMIT 1',
      [authUid]
    );
    if (rows.length === 0) {
      throw new ForbiddenError('El registro de empleados es exclusivo del administrador');
    }
    return { id_persona: rows[0].id_persona };
  }

  /**
   * Solicita correo de recuperación de contraseña: Keycloak envía un enlace a su
   * propia pantalla de "actualizar contraseña" (requiere SMTP en el realm).
   *
   * - Nunca revela si el correo existe: cualquier fallo se registra en el log
   *   del servidor y la respuesta es siempre la misma.
   * - `redirectTo` llega del cliente: solo se acepta si apunta a un origen del
   *   frontend autorizado; es a donde Keycloak regresa al terminar.
   */
  async solicitarReset(email, redirectTo) {
    const destino = esUrlPermitida(redirectTo) ? redirectTo : undefined;
    try {
      await keycloak.enviarCorreoReset(email, destino);
    } catch (e) {
      console.warn('[auth] recuperación de contraseña falló:', e.message);
    }
  }
}

module.exports = AuthService;
