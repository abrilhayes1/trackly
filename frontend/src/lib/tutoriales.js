// Recorridos guiados de la web: uno corto al entrar por primera vez (Mis leads) y uno chico la
// primera vez que se abre cada pantalla. Cada paso señala un elemento marcado con data-tour="..."
// (si no hay elemento, el globo aparece en el centro). Los pasos con soloLider no se le muestran al asesor.
// Pasos interactivos: con tocar: true el recorrido espera a que la persona toque ese elemento (por ejemplo,
// el botón de lead nuevo) y sigue explicando lo que se abrió; esos pasos siguientes llevan despues: true
// porque su elemento todavía no existe cuando arranca el recorrido.
// Abrir la tarjeta de un contacto por primera vez muestra el tutorial 'tarjeta'.
// Qué tutoriales vio cada persona se guarda en su perfil (20_tutoriales.sql) y, por las dudas, en el navegador.

// qué tutorial corresponde a cada pantalla
const DE_VISTA = {
  leads: 'inicio',
  alertas: 'alertas',
  agenda: 'agenda',
  charlas: 'charlas',
  archivo: 'archivo',
  exitosos: 'cerrados',
  perdidos: 'cerrados',
  stats: 'estadisticas',
  perfil: 'perfil',
  panel: 'panel',
  config: 'configuracion',
}

export const claveDeVista = (vista) => DE_VISTA[vista] || null

// los textos usan el nombre que el equipo le da a sus contactos (lead, paciente, prospecto...)
function definiciones({ uno, varios }) {
  return {
    inicio: [
      {
        titulo: '¡Te damos la bienvenida a Trackly!',
        texto: 'En un minuto te mostramos lo principal. Podés salir cuando quieras con Esc o con la cruz.',
      },
      {
        elemento: 'tarjetas',
        titulo: `Tus ${varios}, por urgencia`,
        texto: `Trackly los ordena solo: primero los que están por vencer, después los que nunca contactaste y los que tenés que llamar esta semana. Tocá una tarjeta para ver la lista completa.`,
      },
      {
        elemento: 'filtro-asesor',
        soloLider: true,
        titulo: 'Ver a tu equipo',
        texto: 'Elegí si ver todo el equipo, solo lo tuyo o a una persona. La elección vale para Mis leads, Alertas y Agenda.',
      },
      {
        elemento: 'importar',
        titulo: 'Importar desde Excel',
        texto: `¿Tenés tus ${varios} en una planilla? Subila y se cargan todos de una vez, sin repetir teléfonos ni emails.`,
      },
      {
        elemento: 'buscador',
        titulo: 'Buscador',
        texto: `Encontrá a cualquier ${uno} por nombre, teléfono o email, esté en la lista que esté.`,
      },
      {
        elemento: 'menu',
        titulo: 'El menú',
        texto:
          'Desde acá vas a Alertas de hoy, la Agenda, el Archivo, los casos cerrados y las Estadísticas. La primera vez que entres a cada pantalla te contamos para qué sirve.',
      },
      {
        elemento: 'menu-equipo',
        soloLider: true,
        titulo: 'Tu equipo',
        texto: 'En el Panel ves cómo viene cada asesor. En Configuración definís los plazos, los campos del cierre y las licencias.',
      },
      {
        elemento: 'menu-perfil',
        titulo: 'Tu perfil',
        texto: 'Tu foto, tu contraseña y el modo oscuro. Desde ahí también podés volver a ver estos tutoriales.',
      },
      {
        elemento: 'lead-nuevo',
        tocar: true,
        titulo: `Probalo: cargá un ${uno}`,
        texto: `Tocá el botón + para agregar un ${uno} nuevo.`,
      },
      {
        elemento: 'nuevo-lead-datos',
        despues: true,
        titulo: 'Sus datos',
        texto:
          'El nombre y el teléfono son obligatorios. Si el teléfono o el email ya están cargados, Trackly te avisa para no repetir contactos.',
      },
      {
        elemento: 'nuevo-lead-origen',
        despues: true,
        titulo: 'De dónde viene y qué consultó',
        texto: 'El origen (Instagram, referido, web...) sirve después para ver en Estadísticas qué canal trae más ventas.',
      },
      {
        elemento: 'nuevo-lead-guardar',
        despues: true,
        titulo: 'Guardar',
        texto: `Al guardarlo aparece en "Sin contactar". Si solo estabas mirando, cerrá la ventana con la ✕. Cuando abras un ${uno} por primera vez, te mostramos su tarjeta.`,
      },
    ],
    tarjeta: [
      {
        titulo: `La tarjeta del ${uno}`,
        texto: `Acá está todo sobre este ${uno}: cómo contactarlo, el seguimiento, el cierre y su historia.`,
      },
      {
        elemento: 'tarjeta-interes',
        titulo: 'Nivel de interés',
        texto: 'Marcá qué tan interesado está. Sirve para priorizar y para las estadísticas.',
      },
      {
        elemento: 'tarjeta-contactar',
        titulo: 'Contactar',
        texto: 'Elegí una plantilla y abrí WhatsApp o el email con el mensaje ya escrito, con su nombre.',
      },
      {
        elemento: 'tarjeta-seguimiento',
        titulo: 'Seguimiento',
        texto: `Cuando hables con el ${uno}, tocá "Registré contacto hoy": el plazo para que venza vuelve a empezar. Después programá cuándo lo volvés a contactar.`,
      },
      {
        elemento: 'tarjeta-cierre',
        titulo: 'Cierre',
        texto: 'Cuando se define, cerralo como ganado (con los datos de la venta) o como perdido (con el motivo).',
      },
      {
        elemento: 'tarjeta-historial',
        titulo: 'Historial',
        texto: 'Todo lo que pasó con este contacto queda registrado: quién lo cambió y cuándo.',
      },
    ],
    alertas: [
      {
        titulo: 'Alertas de hoy',
        texto: `Lo urgente del día: los ${varios} que vencen hoy o están por vencer y los recordatorios pendientes. Cuando registrás un contacto, sale de esta lista.`,
      },
    ],
    agenda: [
      {
        titulo: 'Agenda',
        texto: `Tus recordatorios por día o por semana: los que cargás a mano y los próximos contactos de cada ${uno}.`,
      },
      {
        elemento: 'nuevo-recordatorio',
        tocar: true,
        titulo: 'Probalo: nuevo recordatorio',
        texto: 'Tocá el botón para anotar una tarea.',
      },
      {
        elemento: 'recordatorio-cuando',
        despues: true,
        titulo: 'Cuándo',
        texto: 'Elegí el día y la hora. Ese día te aparece en Alertas de hoy.',
      },
      {
        elemento: 'recordatorio-que',
        despues: true,
        titulo: 'Qué hay que hacer',
        texto: 'A quién llamar o qué tarea es, y una nota si hace falta.',
      },
      {
        elemento: 'recordatorio-guardar',
        despues: true,
        titulo: 'Agregar',
        texto: 'Tocá Agregar para guardarlo, o Cancelar si solo estabas mirando.',
      },
    ],
    charlas: [
      {
        titulo: 'Charlas y eventos',
        texto: `Organizá charlas, invitá ${varios} y marcá quién asistió.`,
      },
    ],
    archivo: [
      {
        elemento: 'archivo-pestanas',
        titulo: 'Archivo',
        texto: `Los vencidos son ${varios} que pasaron el plazo sin contacto: cualquiera del equipo los puede reclamar. Si nadie los reclama, pasan a Archivados, desde donde se reactivan.`,
      },
      {
        elemento: 'archivo-archivados',
        tocar: true,
        titulo: 'Probalo: tocá Archivados',
        texto: `Ahí quedan los ${varios} que nadie reclamó a tiempo.`,
      },
      {
        elemento: 'archivo-integrante',
        despues: true,
        tocar: true,
        titulo: 'Probalo: filtrá por persona',
        texto: `Tocá el nombre de alguien del equipo para ver solo sus ${varios}.`,
      },
      {
        elemento: 'archivo-lista',
        despues: true,
        titulo: 'Filtrado',
        texto: `Ahora la lista muestra solo los ${varios} de esa persona, y su nombre queda marcado arriba. Podés combinarlo con el nivel de interés y el buscador.`,
      },
      {
        elemento: 'archivo-todos',
        despues: true,
        tocar: true,
        titulo: 'Volver a ver todos',
        texto: 'Tocá el primero de la fila para sacar el filtro.',
      },
    ],
    cerrados: [
      {
        titulo: 'Casos cerrados',
        texto: `Acá quedan los ${varios} ganados y perdidos, del más nuevo al más viejo. Tocá uno para ver su historia.`,
      },
      {
        elemento: 'buscar-cierres',
        titulo: 'Buscar',
        texto: 'Buscá un caso por nombre, teléfono o email.',
      },
    ],
    estadisticas: [
      {
        titulo: 'Estadísticas',
        texto:
          'En Resumen ves los números del período: cuántos ingresaron, la tasa de contacto, los ganados, la conversión y por qué se pierden.',
      },
      {
        elemento: 'reportes',
        tocar: true,
        titulo: 'Reportes a tu medida',
        texto: 'Además de estos números, podés armar tus propios gráficos. Tocá Reportes.',
      },
      {
        elemento: 'nuevo-reporte',
        despues: true,
        titulo: 'Nuevo reporte',
        texto: 'Elegí qué medir, cómo agruparlo y qué filtrar, con vista previa en vivo. Queda guardado para la próxima.',
      },
      {
        elemento: 'nuevo-reporte',
        despues: true,
        soloLider: true,
        titulo: 'Compartir reportes',
        texto: 'Como líder, podés compartir un reporte para que lo vea todo el equipo.',
      },
    ],
    perfil: [
      {
        elemento: 'perfil-datos',
        titulo: 'Tus datos',
        texto: 'Tu foto y tu nombre se ven en todo el equipo.',
      },
      {
        elemento: 'perfil-preferencias',
        titulo: 'Preferencias',
        texto: `Elegí el modo claro u oscuro, qué pantalla se abre al entrar, cuántos ${varios} ver por sección y los botones para programar el próximo contacto.`,
      },
      {
        elemento: 'perfil-tutoriales',
        titulo: 'Volver a ver los tutoriales',
        texto: 'Si querés repasar cómo funciona algo, desde acá los ves de nuevo.',
      },
    ],
    panel: [
      {
        titulo: 'Panel del equipo',
        texto: `Cómo viene cada asesor: sus ${varios} asignados y los que tiene por vencer. Desde acá también reasignás ${varios}.`,
      },
    ],
    configuracion: [
      {
        titulo: 'Configuración del equipo',
        texto: `Definí cómo trabaja el equipo: el plazo de vencimiento, cómo llaman a sus ${varios}, los campos del cierre, los motivos de pérdida, las invitaciones y las licencias.`,
      },
    ],
  }
}

// los pasos de un tutorial para este rol (vacío si no existe)
export function pasosDe(clave, rol, terminos = { uno: 'lead', varios: 'leads' }) {
  const pasos = definiciones(terminos)[clave] || []
  return pasos.filter((p) => !p.soloLider || rol === 'lider')
}

// tutoriales vistos: los del perfil más los guardados en este navegador
export function unirVistos(...listas) {
  return [...new Set(listas.flatMap((l) => (Array.isArray(l) ? l : [])))]
}

const claveLocal = (userId) => `trackly-tutoriales-${userId}`

export function vistosEnNavegador(userId) {
  try {
    return JSON.parse(localStorage.getItem(claveLocal(userId)) || '[]')
  } catch {
    return []
  }
}

export function guardarEnNavegador(userId, vistos) {
  try {
    localStorage.setItem(claveLocal(userId), JSON.stringify(vistos))
  } catch {
    // sin almacenamiento queda solo lo del perfil
  }
}
