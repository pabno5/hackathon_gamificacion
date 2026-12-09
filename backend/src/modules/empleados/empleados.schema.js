const { z } = require('zod');
const { opcional } = require('../../shared/utils/zodHelpers');

const tipoDocumento = z.enum(['CC', 'TI', 'CE', 'PAS', 'NIT']);
const rolEnum = z.enum(['admin', 'medico', 'recepcionista']);

const crear = z.object({
  tipo_documento: tipoDocumento,
  numero_documento: z.string().trim().min(5).max(30),
  nombres: z.string().trim().min(2).max(100),
  apellidos: z.string().trim().min(2).max(100),
  correo: z.string().email(),
  password: z.string().min(8, 'password debe tener al menos 8 caracteres').max(72),
  rol: rolEnum,
  // Opcionales: "" (campo en blanco del formulario) se guarda como null (C1).
  telefono: opcional(z.string().trim().min(7).max(20)),
  direccion: opcional(z.string().trim().max(200)),
  fecha_nacimiento: opcional(z.string().date()),
});

const reiniciarTour = z.object({
  motivo: z.string().min(1).max(500).optional().nullable(),
});

module.exports = { crear, reiniciarTour };
