// Filtros del buscador de contactos (nombre, teléfono o email), para .or() de Supabase.
// Devuelve null si el texto es muy corto para buscar.
function filtrosBusqueda(consulta) {
  // sacamos comillas, barras y comodines para que no rompan el filtro
  const texto = String(consulta || '')
    .replace(/["\\%*]/g, '')
    .trim();

  if (texto.length < 2) {
    return null;
  }

  const filtros = [`nombre.ilike."%${texto}%"`, `email.ilike."%${texto}%"`, `telefono.ilike."%${texto}%"`];
  // si escribió un email completo, lo buscamos también entre los otros emails de cada contacto
  if (/^[^\s,(){}]+@[^\s,(){}]+$/.test(texto)) {
    filtros.push(`emails_extra.cs.{${texto.toLowerCase()}}`);
  }

  // si escribió un teléfono con espacios o guiones, probamos también solo con los números
  const digitos = texto.replace(/\D/g, '');
  if (digitos.length >= 3 && digitos !== texto) {
    filtros.push(`telefono.ilike."%${digitos}%"`);
  }

  return filtros.join(',');
}

module.exports = { filtrosBusqueda };
