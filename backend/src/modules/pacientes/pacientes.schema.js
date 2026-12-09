const { z } = require('zod');
const { opcional } = require('../../shared/utils/zodHelpers');

const tipoDocumento = z.enum(['CC', 'TI', 'CE', 'PAS', 'NIT']);

const crear = z.object({
  tipo_documento: tipoDocumento,
  numero_documento: z.string().trim().min(5).max(30),
  nombres: z.string().trim().min(2).max(100),
  apellidos: z.string().trim().min(2).max(100),
  // Opcionales: "" (campo en blanco del formulario) se guarda como null (C1).
  fecha_nacimiento: opcional(z.string().date()),
  telefono: opcional(z.string().trim().min(7).max(20)),
  telefono_emergencia: opcional(z.string().trim().min(7).max(20)),
  correo: opcional(z.string().trim().email()),
  direccion: opcional(z.string().trim().max(200)),
});

const actualizar = crear.partial().omit({ numero_documento: true });

const listar = z.object({
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  search: z.string().max(100).optional(),
});

module.exports = { crear, actualizar, listar };
