// Validación de formato vive en empleados.schema.js + validate middleware.
const keycloak = require('../../infrastructure/keycloak');
const {
  ValidationError, NotFoundError, ConflictError, AppError,
} = require('../../shared/errors/AppError');

class EmpleadosService {
  constructor(empleadosRepository, eventBus = null) {
    this.repo = empleadosRepository;
    this.events = eventBus;
  }

  async listar({ soloActivos = false } = {}) {
    return await this.repo.findAll({ soloActivos });
  }

  async obtenerPorId(id) {
    const e = await this.repo.findById(id);
    if (!e) throw new NotFoundError('Empleado');
    return e;
  }

  /**
   * Flujo crítico (ADM-01):
   * 1. Valida datos
   * 2. Crea usuario en Keycloak (email + password)
   * 3. Crea persona + empleado en transacción con auth_uid
   * 4. El trigger de gamificación inicializa progreso automáticamente
   *
   * Si paso 3 falla, se elimina el usuario Auth para no dejar huérfanos.
   */
  async crear(datos, idEmpleadoCreador) {
    if (await this.repo.existeDocumento(datos.numero_documento)) {
      throw new ConflictError('El número de documento ya está registrado');
    }
    if (await this.repo.existeCorreo(datos.correo)) {
      throw new ConflictError('El correo ya está registrado');
    }

    const id_rol = await this.repo.getRolIdPorNombre(datos.rol);
    if (!id_rol) throw new ValidationError(`Rol inválido: ${datos.rol}`);

    // 1. Crear usuario en Keycloak
    let auth_uid;
    try {
      auth_uid = await keycloak.crearUsuario({
        email: datos.correo, password: datos.password, nombres: datos.nombres, apellidos: datos.apellidos,
      });
    } catch (e) {
      if (e.status === 409) throw new ConflictError('El correo ya está registrado en Keycloak');
      if (e.politica) throw new ValidationError(e.message);
      throw new AppError(e.message, 400, 'AUTH_CREATE_FAILED');
    }

    // 2. Crear persona + empleado
    try {
      const { id_persona, id_empleado } = await this.repo.crearPersonaYEmpleado({
        personaData: {
          tipo_documento: datos.tipo_documento,
          numero_documento: datos.numero_documento,
          nombres: datos.nombres,
          apellidos: datos.apellidos,
          fecha_nacimiento: datos.fecha_nacimiento,
          telefono: datos.telefono,
          correo: datos.correo,
          direccion: datos.direccion,
        },
        id_rol,
        auth_uid,
        createdBy: idEmpleadoCreador,
      });
      const empleado = await this.repo.findById(id_empleado);
      this.events?.emit('empleado.created', { empleado, creadoPor: idEmpleadoCreador });
      return empleado;
    } catch (e) {
      // Rollback Auth si falló la inserción
      await keycloak.eliminarUsuario(auth_uid).catch(() => {});
      throw e;
    }
  }

  async desactivar(idEmpleado, actorId) {
    // Un admin no puede desactivarse a sí mismo: si es el único, nadie podría
    // volver a entrar al panel para reactivarlo.
    if (String(idEmpleado) === String(actorId)) {
      throw new ValidationError('No puedes desactivar tu propia cuenta');
    }
    const ok = await this.repo.setActivo(idEmpleado, false, actorId);
    if (!ok) throw new NotFoundError('Empleado');
    this.events?.emit('empleado.desactivado', { idEmpleado });
  }

  async reactivar(idEmpleado, actorId) {
    const ok = await this.repo.setActivo(idEmpleado, true, actorId);
    if (!ok) throw new NotFoundError('Empleado');
  }

  async reiniciarTour(idEmpleado, activadoPor, motivo) {
    const e = await this.repo.findById(idEmpleado);
    if (!e) throw new NotFoundError('Empleado');
    await this.repo.reiniciarTour(idEmpleado, activadoPor, motivo);
    this.events?.emit('tour.reiniciado', { idEmpleado, activadoPor, motivo });
  }
}

module.exports = EmpleadosService;
