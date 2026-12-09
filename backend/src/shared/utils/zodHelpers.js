const { z } = require('zod');

/**
 * Campo opcional que acepta "sin dato" en cualquiera de sus formas:
 * ausente, null o texto vacío / solo espacios. El texto vacío se normaliza a null.
 *
 * Los formularios HTML envían "" en los campos que el usuario deja en blanco;
 * sin esto, un `z.string().date().optional()` rechaza "" y el registro falla (hallazgo C1).
 */
const opcional = (schema) =>
  z.preprocess(
    (v) => (typeof v === 'string' && v.trim() === '' ? null : v),
    schema.optional().nullable()
  );

module.exports = { opcional };
