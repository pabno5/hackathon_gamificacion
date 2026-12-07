const express = require('express');
const router = express.Router();
const {
  createPersona,
  getPersonas,
  getPersonaById,
  updatePersona,
  deletePersona,
  getPersonaByDocumento,
  getPersonaByUID
} = require('../controller/personasController');
const { verifyToken, verifyAdmin, verifyAdminOrEmployee } = require('../utils/authMiddleware');

// Todas las rutas requieren sesión
router.use(verifyToken);

// Rutas específicas (deben ir antes de las rutas con parámetros)
router.get('/documento/:tipo_documento/:numero_documento', verifyAdminOrEmployee, getPersonaByDocumento);
router.get('/me', getPersonaByUID);

// CRUD de personas
router.post('/', verifyAdminOrEmployee, createPersona);
router.get('/', verifyAdminOrEmployee, getPersonas);
router.get('/:id', verifyAdminOrEmployee, getPersonaById);
router.put('/:id', verifyAdminOrEmployee, updatePersona);
router.delete('/:id', verifyAdmin, deletePersona);

module.exports = router;
