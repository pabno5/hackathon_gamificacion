const express = require('express');
const router = express.Router();
const { login, refresh, logout, register, getProfile, getUID } = require('../controller/authController');
const { verifyToken } = require('../utils/authMiddleware');

// Sesión con Keycloak (públicas)
router.post('/login', login);
router.post('/refresh', refresh);
router.post('/logout', logout);

// Registro de empleados (requiere autenticación para capturar UID)
router.post('/register', verifyToken, register);

// Rutas protegidas (requieren autenticación)
router.get('/profile', verifyToken, getProfile);
router.get('/uid', verifyToken, getUID);

module.exports = router;
