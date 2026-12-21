export function iniciales(nombre) {
  return (nombre || '')
    .split(/[\s,]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('')
}

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']

// "5 oct 2026 · 14:30", igual que en el prototipo y en cualquier navegador
export function fechaHoraCorta(iso) {
  const d = new Date(iso)
  const dos = (n) => String(n).padStart(2, '0')
  return `${d.getDate()} ${MESES[d.getMonth()]} ${d.getFullYear()} · ${dos(d.getHours())}:${dos(d.getMinutes())}`
}

// ISO -> valor para <input type="datetime-local"> en hora local
export function aInputDateTime(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  const dos = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}T${dos(d.getHours())}:${dos(d.getMinutes())}`
}

// valor de <input type="datetime-local"> (hora local) -> ISO
export function desdeInputDateTime(valor) {
  return valor ? new Date(valor).toISOString() : null
}

// wa.me necesita el número en formato internacional, sin "+" ni espacios. Para Argentina es
// 54 + 9 + código de área + número, sin el 0 del código de área ni el 15 de los celulares:
//   "011 15 4123-4567", "11 4123 4567" y "+54 11 4123 4567" -> 5491141234567
// Un número con "+" (o "00") de otro país queda como está. Si no alcanza para armarlo (por ejemplo,
// falta el código de área) devuelve null: mejor no abrir el chat que abrir uno equivocado.
export function numeroWhatsApp(telefono) {
  const texto = String(telefono || '').trim()
  let digitos = texto.replace(/\D/g, '')
  if (!digitos) return null

  const internacional = texto.startsWith('+') || digitos.startsWith('00')
  digitos = digitos.replace(/^00/, '')
  if (internacional && !digitos.startsWith('54')) return digitos.length >= 8 ? digitos : null

  // con el código de país: se saca el 54 y el 9 (si estaba) para normalizar
  if (digitos.startsWith('54') && (internacional || digitos.length >= 12)) {
    digitos = digitos.slice(2).replace(/^9/, '')
  }
  digitos = digitos.replace(/^0/, '')

  // el 15 de los celulares va después del código de área (de 2 a 4 dígitos)
  if (digitos.length === 12) {
    const largo = [2, 3, 4].find((n) => digitos.slice(n, n + 2) === '15')
    if (largo) digitos = digitos.slice(0, largo) + digitos.slice(largo + 2)
  }

  // código de área + número son 10 dígitos; ninguno empieza con 15 (eso es un celular sin código de área)
  if (digitos.length !== 10 || digitos.startsWith('15')) return null
  return `549${digitos}`
}

// "recién", "hace 5 min", "hace 3 h", "ayer", "hace 4 días" o la fecha
export function haceCuanto(iso, ahora = new Date()) {
  const minutos = Math.floor((ahora - new Date(iso)) / 60000)
  if (minutos < 1) return 'recién'
  if (minutos < 60) return `hace ${minutos} min`
  const horas = Math.floor(minutos / 60)
  if (horas < 24) return `hace ${horas} h`
  const dias = Math.floor(horas / 24)
  if (dias === 1) return 'ayer'
  if (dias < 7) return `hace ${dias} días`
  return new Date(iso).toLocaleDateString('es-AR', { day: 'numeric', month: 'short' })
}
