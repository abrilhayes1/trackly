import { useCallback, useEffect, useRef, useState } from 'react'
import { apiFetch } from '../lib/api'
import { diasDesde, tieneProximoPaso, etiquetaProximo, fechaProximoContacto } from '../lib/urgencia'
import { proximosDias, horaRecordatorios } from '../lib/preferencias'
import { completar, valoresDe, sirvePara, enlaceWhatsApp, enlaceGmail } from '../lib/plantillas'
import { colorPorInteres, sinCategoria, etiquetaInteres } from '../lib/interes'
import { iniciales, fechaHoraCorta, aInputDateTime, desdeInputDateTime, numeroWhatsApp } from '../lib/formato'
import CierreLead from './CierreLead'
import CharlasLead from './CharlasLead'
import { useConfigEquipo } from '../lib/configEquipo'
import { nombreEventos } from '../lib/charlas'

const niveles = Object.keys(etiquetaInteres)

const textoInactivo = {
  vencido: 'Está vencido: nadie lo contactó a tiempo. Si lo reactivás, pasa a tu nombre.',
  archivo: 'Está archivado. Si lo reactivás, vuelve a estar activo a tu nombre.',
  perdido: 'Está cerrado como perdido. Si volvió a escribir, reactivalo y pasa a tu nombre.',
  ganado: 'Está cerrado como ganado. Si vuelve por otra cosa, reactivalo y pasa a tu nombre.',
}

function Seccion({ titulo, children, tour }) {
  return (
    <div data-tour={tour} className="px-5 py-3.5 border-b border-border-tertiary">
      {titulo && <div className="text-[11px] font-semibold uppercase tracking-[0.05em] text-text-secondary mb-2">{titulo}</div>}
      {children}
    </div>
  )
}

function Pill({ children, clases = 'bg-bg-secondary text-text-secondary border-border-tertiary' }) {
  return <span className={`text-[10px] px-2 py-0.5 rounded-full border ${clases}`}>{children}</span>
}

// copia un texto al portapapeles (con un plan B para navegadores sin acceso al portapapeles)
async function copiarTexto(texto) {
  try {
    await navigator.clipboard.writeText(texto)
    return true
  } catch {
    const campo = document.createElement('textarea')
    campo.value = texto
    campo.setAttribute('readonly', '')
    campo.style.position = 'fixed'
    campo.style.opacity = '0'
    document.body.appendChild(campo)
    campo.select()
    const ok = document.execCommand('copy')
    campo.remove()
    return ok
  }
}

// teléfono o email del contacto, con un botón para copiarlo
function DatoContacto({ valor, tipo, children }) {
  const [copiado, setCopiado] = useState(false)
  useEffect(() => {
    if (!copiado) return
    const t = setTimeout(() => setCopiado(false), 1500)
    return () => clearTimeout(t)
  }, [copiado])

  return (
    <span className="inline-flex items-center gap-1.5 text-[13px] pl-3 pr-1 py-1 rounded-full border border-border-tertiary bg-bg-secondary text-text-primary max-w-full">
      <span className="truncate">{valor}</span>
      <button
        type="button"
        onClick={async () => setCopiado(await copiarTexto(valor))}
        title={copiado ? 'Copiado' : `Copiar ${tipo}`}
        aria-label={copiado ? 'Copiado' : `Copiar ${tipo}`}
        className={`shrink-0 w-7 h-7 rounded-full inline-flex items-center justify-center ${
          copiado ? 'text-green-text bg-green-bg' : 'text-text-tertiary hover:text-text-primary hover:bg-bg-primary'
        }`}
      >
        {copiado ? (
          <svg
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M20 6 9 17l-5-5" />
          </svg>
        ) : (
          <svg
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <rect x="9" y="9" width="12" height="12" rx="2" />
            <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
          </svg>
        )}
      </button>
      {children}
    </span>
  )
}

export default function DetalleLead({ lead, userId, rol, miNombre, equipo, onCerrar, onCambio }) {
  const [historial, setHistorial] = useState([])
  const [cargandoHistorial, setCargandoHistorial] = useState(true)
  const [error, setError] = useState(null)
  const [aviso, setAviso] = useState(null)
  const [guardando, setGuardando] = useState(false)
  const [confirmarReactivar, setConfirmarReactivar] = useState(false)
  const [entrada, setEntrada] = useState('')
  const [recordatorio, setRecordatorio] = useState(aInputDateTime(lead.recordatorio))
  // próximo paso: si se acaba de registrar el contacto se pregunta; "No hace falta" lo oculta
  const [recienContactado, setRecienContactado] = useState(false)
  const [sinProximoOk, setSinProximoOk] = useState(false)
  const campoRecordatorio = useRef(null)
  // plantillas de mensajes (las propias y las del equipo) para WhatsApp y email
  const [plantillas, setPlantillas] = useState([])
  const [plantillaId, setPlantillaId] = useState('')
  // emails: el principal y los otros; se pueden agregar y quitar
  const [nuevoEmail, setNuevoEmail] = useState(null) // null = sin el campo abierto
  const [emailDestino, setEmailDestino] = useState('')
  const [errorEmail, setErrorEmail] = useState(null)

  useEffect(() => {
    apiFetch('/api/plantillas')
      .then(setPlantillas)
      .catch(() => setPlantillas([]))
  }, [])

  const esLider = rol === 'lider'
  const { config } = useConfigEquipo()
  const eventos = !!config?.eventos_habilitado
  const esMio = lead.asesor_id === userId
  const puedeEditar = esLider || esMio
  const nombreAsesor = lead.asesor?.nombre || 'otro asesor'

  const cargarHistorial = useCallback(async () => {
    try {
      setHistorial(await apiFetch(`/api/leads/${lead.id}/historial`))
    } catch (e) {
      setError(e.message)
    } finally {
      setCargandoHistorial(false)
    }
  }, [lead.id])

  // historial al abrir la tarjeta (después de cada cambio se vuelve a pedir con cargarHistorial)
  useEffect(() => {
    apiFetch(`/api/leads/${lead.id}/historial`)
      .then(setHistorial)
      .catch((e) => setError(e.message))
      .finally(() => setCargandoHistorial(false))
  }, [lead.id])

  useEffect(() => {
    function alTeclear(e) {
      if (e.key === 'Escape') onCerrar()
    }
    window.addEventListener('keydown', alTeclear)
    return () => window.removeEventListener('keydown', alTeclear)
  }, [onCerrar])

  // alFallar: para mostrar el error al lado de lo que se estaba editando (si no, va abajo de todo)
  async function guardarCambios(cambios, alFallar = setError) {
    setGuardando(true)
    setError(null)
    setAviso(null)
    try {
      const respuesta = await apiFetch(`/api/leads/${lead.id}`, {
        method: 'PATCH',
        body: JSON.stringify(cambios),
      })
      const { advertencia, ...datos } = respuesta
      if (advertencia) setAviso(advertencia)
      onCambio(datos)
      await cargarHistorial()
      return true
    } catch (e) {
      alFallar(e.message)
      return false
    } finally {
      setGuardando(false)
    }
  }

  async function agregarEntrada() {
    const texto = entrada.trim()
    if (!texto) return
    setGuardando(true)
    setError(null)
    try {
      const nueva = await apiFetch(`/api/leads/${lead.id}/historial`, {
        method: 'POST',
        body: JSON.stringify({ texto }),
      })
      setHistorial((actual) => [nueva, ...actual])
      setEntrada('')
    } catch (e) {
      setError(e.message)
    } finally {
      setGuardando(false)
    }
  }

  // cualquiera del equipo puede reactivar un contacto que no esté activo: pasa a su nombre
  async function reactivar() {
    setGuardando(true)
    setError(null)
    try {
      const ruta = lead.estado === 'vencido' ? 'reclamar' : 'reactivar'
      const datos = await apiFetch(`/api/leads/${lead.id}/${ruta}`, { method: 'POST' })
      onCambio({ ...datos, asesor: { nombre: miNombre } })
      setConfirmarReactivar(false)
      await cargarHistorial()
    } catch (e) {
      setError(e.message)
    } finally {
      setGuardando(false)
    }
  }

  // al guardar un cierre: el lead cambia de estado y el historial tiene una línea nueva
  function alGuardarCierre(cierre) {
    onCambio({ estado: cierre.tipo })
    cargarHistorial()
  }

  const habiles = !!config?.dias_habiles
  const dias = diasDesde(lead.ultimo_contacto || lead.fecha_ingreso, habiles)
  // "hoy" se decide con días corridos (con días hábiles, el lunes un contacto del viernes da 0)
  const corridos = diasDesde(lead.ultimo_contacto || lead.fecha_ingreso)
  const hoy = corridos === 0
  const textoDias = lead.ultimo_contacto
    ? hoy
      ? 'Contactado hoy'
      : corridos === 1
        ? 'Contactado ayer'
        : `${dias} ${habiles ? (dias === 1 ? 'día hábil' : 'días hábiles') : 'días'} sin contacto`
    : hoy
      ? 'Ingresó hoy'
      : `Ingresó hace ${dias} días · sin contactar`

  const colores = lead.interes ? colorPorInteres[lead.interes] : sinCategoria
  const plantilla = plantillas.find((p) => p.id === plantillaId)
  const valores = valoresDe(lead, { miNombre, equipo })
  const whatsapp = numeroWhatsApp(lead.telefono)
  const emails = [lead.email, ...(lead.emails_extra || [])].filter(Boolean)
  const destino = emails.includes(emailDestino) ? emailDestino : emails[0]

  async function agregarEmail(e) {
    e.preventDefault()
    const email = (nuevoEmail || '').trim().toLowerCase()
    setErrorEmail(null)
    if (!email) return setNuevoEmail(null)
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return setErrorEmail('Ese email no es válido.')
    if (emails.includes(email)) return setNuevoEmail(null)
    const ok = await guardarCambios(lead.email ? { emails_extra: [...(lead.emails_extra || []), email] } : { email }, setErrorEmail)
    if (ok) setNuevoEmail(null)
  }

  // si se quita el principal, el siguiente pasa a ser el principal
  function quitarEmail(email) {
    if (!window.confirm(`¿Quitar ${email} de este contacto?`)) return
    const resto = emails.filter((x) => x !== email)
    guardarCambios({ email: resto[0] ?? null, emails_extra: resto.slice(1) }, setErrorEmail)
  }
  const inputClase =
    'text-xs px-2.5 py-1.5 rounded-md border border-border-secondary bg-bg-secondary text-text-primary focus:outline-none focus:border-accent focus:bg-bg-primary disabled:opacity-60 disabled:cursor-not-allowed'
  const botonSecundario =
    'text-[11px] font-medium px-2.5 py-1.5 rounded-md border border-border-secondary bg-bg-primary text-text-secondary hover:bg-bg-secondary disabled:opacity-50 disabled:cursor-not-allowed'

  return (
    <div
      className="ventana-fondo fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: 'var(--color-overlay)' }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onCerrar()
      }}
    >
      <div
        className="ventana bg-bg-primary rounded-2xl w-full max-w-110 max-h-[90vh] overflow-auto"
        style={{ boxShadow: '0 20px 60px rgba(0, 0, 0, 0.2)' }}
      >
        <div className="flex items-start gap-[11px] px-5 py-4 border-b border-border-tertiary">
          <div className="w-10 h-10 rounded-full bg-avatar-bg text-avatar-text flex items-center justify-center text-[13px] font-semibold shrink-0">
            {iniciales(lead.nombre)}
          </div>
          <div className="min-w-0">
            <div className="text-[15px] font-semibold text-text-primary">{lead.nombre}</div>
            <div className="text-[11px] text-text-secondary mt-px">
              Ingresó el{' '}
              {new Date(lead.fecha_ingreso).toLocaleDateString('es-AR', {
                day: 'numeric',
                month: 'short',
              })}
              {lead.origen ? ` · ${lead.origen}` : ''}
            </div>
          </div>
          <div className="ml-auto flex items-center gap-2 shrink-0">
            {/* RF10: destacar el lead para verlo arriba de todo en Mis leads */}
            <button
              onClick={() => guardarCambios({ destacado: !lead.destacado })}
              disabled={!puedeEditar || guardando}
              title={lead.destacado ? 'Quitar de destacados' : 'Marcar como destacado'}
              className={`text-lg leading-none disabled:opacity-40 disabled:cursor-not-allowed ${
                lead.destacado ? 'text-amber-border' : 'text-text-tertiary hover:text-amber-border'
              }`}
            >
              {lead.destacado ? '★' : '☆'}
            </button>
            <button onClick={onCerrar} className="text-lg leading-none text-text-tertiary hover:text-text-primary">
              ✕
            </button>
          </div>
        </div>

        {lead.estado !== 'activo' && (
          <div className="px-5 py-2.5 border-b text-[11px] bg-accent/[0.06] border-border-tertiary text-text-primary flex items-center gap-3">
            <span className="flex-1">
              {textoInactivo[lead.estado]}
              {confirmarReactivar && ' Va a dejar de contar como ganado en las estadísticas hasta que lo vuelvas a cerrar.'}
            </span>
            {confirmarReactivar && (
              <button
                onClick={() => setConfirmarReactivar(false)}
                className="text-[11px] px-2.5 py-1.5 rounded-md border border-border-secondary"
              >
                Cancelar
              </button>
            )}
            <button
              onClick={() => (lead.estado === 'ganado' && !confirmarReactivar ? setConfirmarReactivar(true) : reactivar())}
              disabled={guardando}
              className="text-[11px] font-medium px-3 py-1.5 rounded-md bg-accent text-white disabled:opacity-50"
            >
              {confirmarReactivar ? 'Sí, reactivar' : 'Reactivar'}
            </button>
          </div>
        )}

        {!esMio && lead.estado === 'activo' && (
          <div className="px-5 py-2.5 border-b text-[11px] bg-amber-bg border-amber-border text-amber-text">
            Este contacto está asignado a <strong>{nombreAsesor}</strong>.{' '}
            {esLider
              ? 'Como líder del equipo podés modificarlo.'
              : 'Podés verlo y dejarle notas (le llega un aviso), pero no modificarlo mientras esté vigente.'}
          </div>
        )}

        <Seccion>
          <div className="flex flex-wrap gap-1.5">
            <Pill>{textoDias}</Pill>
            <Pill clases={`${colores.bg} ${colores.text} ${colores.border}`}>
              {lead.interes ? etiquetaInteres[lead.interes] : 'Sin categoría'}
            </Pill>
            {lead.estado !== 'activo' && <Pill>{lead.estado}</Pill>}
          </div>
        </Seccion>

        <Seccion titulo="Consulta original">
          <div className="bg-bg-secondary rounded-md px-3.5 py-2.5 text-xs text-text-secondary leading-relaxed">
            {lead.consulta || 'Sin consulta registrada.'}
          </div>
          <div className="flex flex-wrap items-center gap-2 mt-2.5">
            {lead.telefono && <DatoContacto valor={lead.telefono} tipo="teléfono" />}
            {emails.map((email) => (
              <DatoContacto key={email} valor={email} tipo="email">
                {puedeEditar && (
                  <button
                    onClick={() => quitarEmail(email)}
                    disabled={guardando}
                    title="Quitar este email"
                    aria-label="Quitar este email"
                    className="shrink-0 w-7 h-7 -ml-1 rounded-full inline-flex items-center justify-center text-base text-text-tertiary hover:text-red-text hover:bg-bg-primary disabled:opacity-50"
                  >
                    ×
                  </button>
                )}
              </DatoContacto>
            ))}
            {puedeEditar &&
              (nuevoEmail === null ? (
                <button
                  onClick={() => setNuevoEmail('')}
                  className="text-[13px] px-3 py-1.5 rounded-full border border-dashed border-border-secondary text-text-secondary hover:text-text-primary"
                >
                  + email
                </button>
              ) : (
                <form onSubmit={agregarEmail} className="flex items-center gap-1">
                  <input
                    autoFocus
                    type="email"
                    value={nuevoEmail}
                    onChange={(e) => setNuevoEmail(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') {
                        e.stopPropagation()
                        setNuevoEmail(null)
                      }
                    }}
                    placeholder="otro@email.com"
                    className="text-[13px] px-3 py-1.5 rounded-full border border-border-secondary bg-bg-secondary text-text-primary focus:outline-none focus:border-accent w-56"
                  />
                  <button type="submit" disabled={guardando} className="text-[11px] font-medium text-accent disabled:opacity-50">
                    Agregar
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setNuevoEmail(null)
                      setErrorEmail(null)
                    }}
                    className="text-[11px] text-text-tertiary"
                  >
                    Cancelar
                  </button>
                </form>
              ))}
          </div>
          {errorEmail && <p className="text-[11px] text-red-text mt-1.5">{errorEmail}</p>}
        </Seccion>

        <Seccion titulo="Nivel de interés" tour="tarjeta-interes">
          <div className="grid grid-cols-3 gap-1">
            {niveles.map((nivel) => {
              const seleccionado = lead.interes === nivel
              const c = colorPorInteres[nivel]
              return (
                <button
                  key={nivel}
                  disabled={!puedeEditar || guardando}
                  onClick={() => !seleccionado && guardarCambios({ interes: nivel })}
                  className={`text-[11px] font-medium py-[5px] px-1 rounded-md border text-center disabled:cursor-not-allowed disabled:opacity-60 ${
                    seleccionado
                      ? `${c.bg} ${c.text} ${c.border}`
                      : 'bg-bg-primary text-text-primary border-border-tertiary hover:bg-bg-secondary'
                  }`}
                >
                  {etiquetaInteres[nivel]}
                </button>
              )
            })}
          </div>
        </Seccion>

        <Seccion titulo="Contactar" tour="tarjeta-contactar">
          {plantillas.length > 0 && (whatsapp || destino) && (
            <select value={plantillaId} onChange={(e) => setPlantillaId(e.target.value)} className={`${inputClase} w-full mb-2`}>
              <option value="">Sin plantilla (mensaje en blanco)</option>
              {plantillas.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nombre}
                  {p.compartida ? ' · del equipo' : ''}
                  {p.canal === 'whatsapp' ? ' · WhatsApp' : p.canal === 'email' ? ' · email' : ''}
                </option>
              ))}
            </select>
          )}
          {plantilla && (
            <div className="text-[11px] text-text-secondary bg-bg-secondary rounded-md px-3 py-2 mb-2 whitespace-pre-line max-h-28 overflow-auto">
              {plantilla.asunto && sirvePara(plantilla, 'email') && (
                <div className="font-medium text-text-primary mb-0.5">{completar(plantilla.asunto, valores)}</div>
              )}
              {completar(plantilla.texto, valores)}
            </div>
          )}
          {emails.length > 1 && (
            <select value={destino} onChange={(e) => setEmailDestino(e.target.value)} className={`${inputClase} w-full mb-2`}>
              {emails.map((email) => (
                <option key={email} value={email}>
                  Correo a {email}
                </option>
              ))}
            </select>
          )}
          <div className="flex gap-1.5">
            {whatsapp ? (
              plantilla && !sirvePara(plantilla, 'whatsapp') ? (
                <span className="flex-1 text-center text-xs py-2 rounded-md border border-border-tertiary text-text-tertiary">
                  Esta plantilla es solo para email
                </span>
              ) : (
                <a
                  href={enlaceWhatsApp(whatsapp, plantilla ? completar(plantilla.texto, valores) : '')}
                  target="_blank"
                  rel="noreferrer"
                  className="flex-1 text-center text-xs font-medium py-2 rounded-md border border-green-border bg-green-bg text-green-text hover:opacity-90"
                >
                  WhatsApp
                </a>
              )
            ) : (
              <span
                className="flex-1 text-center text-xs py-2 rounded-md border border-border-tertiary text-text-tertiary"
                title={
                  lead.telefono
                    ? 'Para abrir WhatsApp, el teléfono tiene que tener el código de área (por ejemplo, 11 4123 4567)'
                    : undefined
                }
              >
                {lead.telefono ? 'Falta el código de área' : 'Sin teléfono'}
              </span>
            )}
            {destino ? (
              plantilla && !sirvePara(plantilla, 'email') ? (
                <span className="flex-1 text-center text-xs py-2 rounded-md border border-border-tertiary text-text-tertiary">
                  Esta plantilla es solo para WhatsApp
                </span>
              ) : (
                <a
                  href={enlaceGmail(
                    destino,
                    plantilla ? { asunto: completar(plantilla.asunto || '', valores), texto: completar(plantilla.texto, valores) } : {},
                  )}
                  target="_blank"
                  rel="noreferrer"
                  className="flex-1 text-center text-xs font-medium py-2 rounded-md border border-border-secondary bg-bg-primary text-text-primary hover:bg-bg-secondary"
                >
                  Enviar correo
                </a>
              )
            ) : (
              <span className="flex-1 text-center text-xs py-2 rounded-md border border-border-tertiary text-text-tertiary">Sin email</span>
            )}
          </div>
        </Seccion>

        <Seccion titulo="Seguimiento" tour="tarjeta-seguimiento">
          <div className="flex items-center justify-between gap-2 mb-2.5">
            <div>
              <div className="text-[10px] text-text-tertiary">Último contacto</div>
              <div className="text-xs text-text-primary">
                {lead.ultimo_contacto ? fechaHoraCorta(lead.ultimo_contacto) : 'Todavía sin contactar'}
              </div>
            </div>
            <button
              disabled={!puedeEditar || guardando}
              onClick={() => {
                setRecienContactado(true)
                setSinProximoOk(false)
                guardarCambios({ ultimo_contacto: new Date().toISOString() })
              }}
              className={botonSecundario}
            >
              Registré contacto hoy
            </button>
          </div>

          {/* contactado pero sin próximo contacto programado: botones rápidos para programarlo */}
          {puedeEditar && lead.estado === 'activo' && lead.ultimo_contacto && !tieneProximoPaso(lead) && !sinProximoOk && (
            <div className="rounded-md border border-purple-border/50 bg-purple-bg px-3 py-2.5 mb-2.5">
              <div className="text-xs font-medium text-purple-text mb-2">
                {recienContactado ? '¿Cuándo lo volvés a contactar?' : 'Sin próximo contacto programado'}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {proximosDias().map((dias) => (
                  <button
                    key={dias}
                    disabled={guardando}
                    onClick={() => {
                      const fecha = fechaProximoContacto(dias, new Date(), horaRecordatorios())
                      setRecordatorio(aInputDateTime(fecha))
                      guardarCambios({ recordatorio: fecha })
                    }}
                    className={botonSecundario}
                  >
                    {etiquetaProximo(dias)}
                  </button>
                ))}
                <button
                  disabled={guardando}
                  onClick={() => {
                    // abre el calendario del campo Recordatorio (o lo enfoca si el navegador no puede)
                    campoRecordatorio.current?.focus()
                    campoRecordatorio.current?.showPicker?.()
                  }}
                  className={botonSecundario}
                >
                  Elegir fecha
                </button>
                <button
                  disabled={guardando}
                  onClick={() => setSinProximoOk(true)}
                  className="text-[11px] px-2 py-1.5 text-text-tertiary hover:text-text-primary"
                >
                  No hace falta
                </button>
              </div>
            </div>
          )}

          <div className="text-[10px] text-text-tertiary mb-1">Recordatorio</div>
          <div className="flex gap-1.5">
            <input
              ref={campoRecordatorio}
              type="datetime-local"
              value={recordatorio}
              disabled={!puedeEditar || guardando}
              onChange={(e) => setRecordatorio(e.target.value)}
              className={`${inputClase} flex-1`}
            />
            <button
              disabled={!puedeEditar || guardando || !recordatorio || recordatorio === aInputDateTime(lead.recordatorio)}
              onClick={() => guardarCambios({ recordatorio: desdeInputDateTime(recordatorio) })}
              className={botonSecundario}
            >
              Guardar
            </button>
            {lead.recordatorio && (
              <button
                disabled={!puedeEditar || guardando}
                onClick={() => {
                  setRecordatorio('')
                  guardarCambios({ recordatorio: null })
                }}
                className={botonSecundario}
              >
                Quitar
              </button>
            )}
          </div>
        </Seccion>

        {eventos && (
          <Seccion titulo={nombreEventos(config?.termino_evento)}>
            <CharlasLead lead={lead} puedeEditar={puedeEditar} onCambio={() => cargarHistorial()} />
          </Seccion>
        )}

        <Seccion titulo="Cierre" tour="tarjeta-cierre">
          <CierreLead lead={lead} puedeEditar={puedeEditar} onGuardado={alGuardarCierre} />
        </Seccion>

        <Seccion titulo="Historial" tour="tarjeta-historial">
          {/* cualquiera del equipo puede dejar una nota; si el contacto es de otro, le llega un aviso */}
          <div className="flex gap-1.5 mb-3">
            <input
              value={entrada}
              onChange={(e) => setEntrada(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') agregarEntrada()
              }}
              disabled={guardando}
              placeholder={esMio || !lead.asesor_id ? 'Registrá una interacción...' : `Dejale una nota a ${nombreAsesor.split(' ')[0]}...`}
              className={`${inputClase} flex-1`}
            />
            <button
              onClick={agregarEntrada}
              disabled={guardando || !entrada.trim()}
              className="text-[11px] font-medium px-3 py-1.5 rounded-md bg-accent text-white hover:bg-accent-dark disabled:opacity-50 disabled:cursor-not-allowed"
            >
              + Agregar
            </button>
          </div>

          {error && <p className="text-xs text-red-text bg-red-bg border border-red-border rounded-md px-3 py-2 mb-2">{error}</p>}
          {aviso && <p className="text-xs text-amber-text bg-amber-bg border border-amber-border rounded-md px-3 py-2 mb-2">{aviso}</p>}

          {cargandoHistorial && <p className="text-xs text-text-tertiary">Cargando historial...</p>}
          {!cargandoHistorial && historial.length === 0 && (
            <p className="text-xs text-text-tertiary">Todavía no hay actividad registrada.</p>
          )}

          {historial.map((item) => (
            <div key={item.id} className="flex gap-[7px] py-1.5 border-b border-border-tertiary last:border-b-0">
              <span className="w-1.5 h-1.5 rounded-full bg-border-secondary mt-1 shrink-0" />
              <div>
                <div className="text-[11px] text-text-secondary leading-snug">{item.texto}</div>
                <div className="text-[10px] text-text-tertiary mt-px">
                  {fechaHoraCorta(item.created_at)}
                  {item.autor?.nombre ? ` · ${item.autor.nombre}` : ''}
                </div>
              </div>
            </div>
          ))}
        </Seccion>
      </div>
    </div>
  )
}
