const { query, transaction } = require('../config/dataconnect');
const { buscarPacientePorDocumento, normalizarNumero, TIPOS_DOCUMENTO } = require('../services/pacientesProvider');

// Crear una persona
const createPersona = async (req, res) => {
  try {
    const {
      tipo_documento,
      nombres,
      apellidos, 
      fecha_nacimiento,
      telefono, 
      correo, 
      direccion 
    } = req.body;
    const numero_documento = normalizarNumero(req.body.numero_documento);

    // Validar campos requeridos
    if (!tipo_documento || !numero_documento || !nombres || !apellidos) {
      return res.status(400).json({
        success: false,
        message: 'tipo_documento, numero_documento, nombres y apellidos son obligatorios'
      });
    }

    // Validar tipo de documento
    if (!TIPOS_DOCUMENTO.includes(tipo_documento)) {
      return res.status(400).json({
        success: false,
        message: `El tipo_documento debe ser uno de: ${TIPOS_DOCUMENTO.join(', ')}`
      });
    }

    // Verificar si el documento (tipo + número) ya existe
    const checkDoc = await query(
      'SELECT id_persona FROM personas WHERE tipo_documento = $1 AND numero_documento = $2',
      [tipo_documento, numero_documento]
    );

    if (checkDoc.rows.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'El número de documento ya está registrado'
      });
    }

    // Verificar si el correo ya existe (si se proporciona)
    if (correo) {
      const checkCorreo = await query(
        'SELECT id_persona FROM personas WHERE correo = $1',
        [correo]
      );

      if (checkCorreo.rows.length > 0) {
        return res.status(400).json({
          success: false,
          message: 'El correo ya está registrado'
        });
      }
    }

    // Insertar persona
    const result = await query(
      `INSERT INTO personas (
        tipo_documento, numero_documento, nombres, apellidos,
        fecha_nacimiento, telefono, correo, direccion
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING *`,
      [
        tipo_documento,
        numero_documento,
        nombres,
        apellidos,
        fecha_nacimiento || null,
        telefono || null,
        correo || null,
        direccion || null
      ]
    );

    res.status(201).json({
      success: true,
      message: 'Persona creada exitosamente',
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Error al crear persona:', error);
    res.status(500).json({
      success: false,
      message: 'Error al crear persona',
      error: error.message
    });
  }
};

// Obtener todas las personas con filtros
const getPersonas = async (req, res) => {
  try {
    const { tipo_documento, search, limit, offset } = req.query;

    let sqlQuery = 'SELECT * FROM personas WHERE 1=1';
    const params = [];
    let paramCount = 1;

    // Aplicar filtros
    if (tipo_documento) {
      sqlQuery += ` AND tipo_documento = $${paramCount}`;
      params.push(tipo_documento);
      paramCount++;
    }

    if (search) {
      sqlQuery += ` AND (
        LOWER(nombres) LIKE $${paramCount} OR
        LOWER(apellidos) LIKE $${paramCount} OR
        numero_documento LIKE $${paramCount} OR
        LOWER(correo) LIKE $${paramCount}
      )`;
      params.push(`%${search.toLowerCase()}%`);
      paramCount++;
    }

    // Ordenar
    sqlQuery += ' ORDER BY fecha_registro DESC';

    // Paginación
    if (limit) {
      sqlQuery += ` LIMIT $${paramCount}`;
      params.push(parseInt(limit, 10));
      paramCount++;
    } else {
      sqlQuery += ' LIMIT 100';
    }

    if (offset) {
      sqlQuery += ` OFFSET $${paramCount}`;
      params.push(parseInt(offset, 10));
    }

    const result = await query(sqlQuery, params);

    res.json({
      success: true,
      count: result.rows.length,
      data: result.rows
    });
  } catch (error) {
    console.error('Error al obtener personas:', error);
    res.status(500).json({
      success: false,
      message: 'Error al obtener personas',
      error: error.message
    });
  }
};

// Obtener una persona por ID
const getPersonaById = async (req, res) => {
  try {
    const { id } = req.params;

    const result = await query(
      'SELECT * FROM personas WHERE id_persona = $1',
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Persona no encontrada'
      });
    }

    res.json({
      success: true,
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Error al obtener persona:', error);
    res.status(500).json({
      success: false,
      message: 'Error al obtener persona',
      error: error.message
    });
  }
};

// Actualizar una persona
const updatePersona = async (req, res) => {
  try {
    const { id } = req.params;
    const updates = req.body;

    // Verificar que la persona existe
    const checkPersona = await query(
      'SELECT * FROM personas WHERE id_persona = $1',
      [id]
    );

    if (checkPersona.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Persona no encontrada'
      });
    }

    const personaActual = checkPersona.rows[0];

    // Si se actualiza el correo, verificar que no esté en uso
    if (updates.correo && updates.correo !== personaActual.correo) {
      const checkCorreo = await query(
        'SELECT id_persona FROM personas WHERE correo = $1 AND id_persona != $2',
        [updates.correo, id]
      );

      if (checkCorreo.rows.length > 0) {
        return res.status(400).json({
          success: false,
          message: 'El correo ya está en uso'
        });
      }
    }

    // Si se actualiza el numero_documento, verificar que no esté en uso
    if (updates.numero_documento || updates.tipo_documento) {
      const checkDoc = await query(
        'SELECT id_persona FROM personas WHERE tipo_documento = $1 AND numero_documento = $2 AND id_persona != $3',
        [updates.tipo_documento || personaActual.tipo_documento, updates.numero_documento || personaActual.numero_documento, id]
      );

      if (checkDoc.rows.length > 0) {
        return res.status(400).json({
          success: false,
          message: 'El número de documento ya está en uso'
        });
      }
    }

    // Construir query de actualización dinámicamente
    const campos = [];
    const valores = [];
    let paramCount = 1;

    const camposPermitidos = [
      'tipo_documento', 'numero_documento', 'nombres', 'apellidos',
      'fecha_nacimiento', 'telefono', 'correo', 'direccion'
    ];

    camposPermitidos.forEach(campo => {
      if (updates[campo] !== undefined) {
        campos.push(`${campo} = $${paramCount}`);
        valores.push(updates[campo]);
        paramCount++;
      }
    });

    if (campos.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No hay campos para actualizar'
      });
    }

    valores.push(id);

    const result = await query(
      `UPDATE personas SET ${campos.join(', ')} WHERE id_persona = $${paramCount} RETURNING *`,
      valores
    );

    res.json({
      success: true,
      message: 'Persona actualizada exitosamente',
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Error al actualizar persona:', error);
    res.status(500).json({
      success: false,
      message: 'Error al actualizar persona',
      error: error.message
    });
  }
};

// Eliminar una persona
const deletePersona = async (req, res) => {
  try {
    const { id } = req.params;

    // Verificar que la persona existe
    const checkPersona = await query(
      'SELECT * FROM personas WHERE id_persona = $1',
      [id]
    );

    if (checkPersona.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Persona no encontrada'
      });
    }

    // Eliminar (las foreign keys CASCADE eliminarán registros relacionados)
    await query('DELETE FROM personas WHERE id_persona = $1', [id]);

    res.json({
      success: true,
      message: 'Persona eliminada exitosamente'
    });
  } catch (error) {
    console.error('Error al eliminar persona:', error);
    
    // Manejar error de foreign key constraint
    if (error.code === '23503') {
      return res.status(400).json({
        success: false,
        message: 'No se puede eliminar la persona porque tiene registros relacionados',
        error: error.message
      });
    }

    res.status(500).json({
      success: false,
      message: 'Error al eliminar persona',
      error: error.message
    });
  }
};

// Registra quién consultó qué documento. Nunca bloquea la consulta si falla.
const auditarConsulta = (req, tipo, numero, paciente, fuente) => query(
  `INSERT INTO audit_log (tabla_afectada, accion, id_registro, datos_nuevos, id_empleado, ip_address, user_agent)
   VALUES ('personas', 'SELECT', $1, $2, (SELECT id_empleado FROM empleados WHERE auth_uid = $3 LIMIT 1), $4, $5)`,
  [
    paciente?.id_persona || null,
    { tipo_documento: tipo, numero_documento: numero, encontrado: !!paciente, fuente, uid: req.user?.uid },
    req.user?.uid || null,
    req.ip?.slice(0, 45) || null,
    req.get('user-agent')?.slice(0, 500) || null
  ]
).catch((error) => console.warn('No se pudo auditar la consulta de paciente:', error.message));

// Buscar paciente por tipo y número de documento (vía proveedor de pacientes)
const getPersonaByDocumento = async (req, res) => {
  try {
    const { tipo_documento, numero_documento } = req.params;

    if (!TIPOS_DOCUMENTO.includes(tipo_documento)) {
      return res.status(400).json({
        success: false,
        message: `El tipo_documento debe ser uno de: ${TIPOS_DOCUMENTO.join(', ')}`
      });
    }

    const { paciente, fuente, aviso } = await buscarPacientePorDocumento(tipo_documento, numero_documento);
    await auditarConsulta(req, tipo_documento, numero_documento, paciente, fuente);

    if (!paciente) {
      return res.status(404).json({
        success: false,
        message: 'Persona no encontrada',
        aviso
      });
    }

    res.json({
      success: true,
      data: paciente,
      fuente,
      aviso
    });
  } catch (error) {
    console.error('Error al buscar persona por documento:', error);
    res.status(500).json({
      success: false,
      message: 'Error al buscar persona',
      error: error.message
    });
  }
};

module.exports = {
  createPersona,
  getPersonas,
  getPersonaById,
  updatePersona,
  deletePersona,
  getPersonaByDocumento,
  // Agregado: obtener persona del usuario autenticado por UID
  getPersonaByUID: async (req, res) => {
    try {
      const uid = req.user?.uid;
      if (!uid) {
        return res.status(401).json({ success: false, message: 'No autenticado' });
      }

      const result = await query('SELECT * FROM personas WHERE uid = $1', [uid]);
      if (result.rows.length === 0) {
        return res.status(404).json({ success: false, message: 'Persona no encontrada' });
      }

      return res.status(200).json({ success: true, data: result.rows[0] });
    } catch (error) {
      console.error('Error al obtener persona por UID:', error);
      return res.status(500).json({ success: false, message: 'Error al obtener persona', error: error.message });
    }
  }
};
