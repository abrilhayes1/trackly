const notificacionesService = require('../services/notificacionesService');

async function listar(req, res) {
  res.json(await notificacionesService.listar(req.supabase));
}

async function marcarLeidas(req, res) {
  res.json(await notificacionesService.marcarLeidas(req.supabase, req.body));
}

module.exports = { listar, marcarLeidas };
