const express = require('express');
const router = express.Router();
const { requireAuth } = require('../middleware/auth');
const notificaciones = require('../controllers/notificacionesController');

router.get('/', requireAuth, notificaciones.listar);
router.post('/leidas', requireAuth, notificaciones.marcarLeidas);

module.exports = router;
