// Avisos de cada usuario (21_notas_y_avisos.sql). Los crea la base cuando alguien escribe en el
// historial de un contacto ajeno; la RLS hace que cada uno vea y marque solo los suyos.
const { ErrorHttp, lanzarSiError } = require('../lib/errores');

const ULTIMOS = 30;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// si todavía no se corrió el script 21, no hay avisos (en vez de un error en cada pantalla)
const faltaLaTabla = (error) => error && ['42P01', 'PGRST205'].includes(error.code);

async function contarNoLeidas(supabase) {
  const { count, error } = await supabase.from('notificaciones').select('id', { count: 'exact', head: true }).eq('leida', false);
  if (faltaLaTabla(error)) return 0;
  lanzarSiError(error);
  return count ?? 0;
}

async function listar(supabase) {
  const { data, error } = await supabase
    .from('notificaciones')
    .select('id, tipo, cantidad, texto, leida, created_at, lead_id, autor:profiles!autor_id(nombre), lead:leads!lead_id(nombre)')
    .order('created_at', { ascending: false })
    .limit(ULTIMOS);
  if (faltaLaTabla(error)) return { noLeidas: 0, avisos: [] };
  lanzarSiError(error);
  return { noLeidas: await contarNoLeidas(supabase), avisos: data };
}

// sin ids: marca todos
async function marcarLeidas(supabase, body) {
  const ids = body?.ids;
  if (ids !== undefined && (!Array.isArray(ids) || ids.length > 100 || !ids.every((id) => UUID.test(id)))) {
    throw new ErrorHttp(400, 'Los avisos no son válidos');
  }
  let consulta = supabase.from('notificaciones').update({ leida: true }).eq('leida', false);
  if (ids) consulta = consulta.in('id', ids);
  const { error } = await consulta;
  if (!faltaLaTabla(error)) lanzarSiError(error);
  return { noLeidas: await contarNoLeidas(supabase) };
}

module.exports = { listar, marcarLeidas };
