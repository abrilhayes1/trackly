// Campanita de avisos: cuando alguien escribe en un contacto tuyo o te asignan contactos.
// Se actualiza cada minuto y al volver a la pestaña.
import { useCallback, useEffect, useRef, useState } from 'react'
import { apiFetch } from '../lib/api'
import { haceCuanto } from '../lib/formato'

const CADA_MS = 60 * 1000

// la primera línea de cada aviso, según el tipo
function titulo(a) {
  const quien = a.autor?.nombre?.split(' ')[0] || 'Alguien'
  const lead = a.lead?.nombre || 'un contacto'
  if (a.tipo === 'importados') {
    return (
      <>
        <strong className="font-semibold">{quien}</strong> te asignó{' '}
        <strong className="font-semibold">{a.cantidad === 1 ? '1 contacto' : `${a.cantidad} contactos`}</strong>
      </>
    )
  }
  return (
    <>
      <strong className="font-semibold">{quien}</strong> {a.tipo === 'asignado' ? 'te asignó a' : 'escribió en'}{' '}
      <strong className="font-semibold">{lead}</strong>
    </>
  )
}

export default function Avisos({ onAbrirLead, onVerLeads, onNuevos, cambios }) {
  const [datos, setDatos] = useState({ noLeidas: 0, avisos: [] })
  const [abierto, setAbierto] = useState(false)
  const caja = useRef(null)
  const ultimo = useRef(null)

  // si llegó un aviso nuevo, la lista de contactos se recarga (puede haber uno asignado)
  const cargar = useCallback(() => {
    apiFetch('/api/notificaciones')
      .then((d) => {
        const masNuevo = d.avisos[0]?.created_at ?? null
        if (ultimo.current !== null && masNuevo && masNuevo > ultimo.current) onNuevos?.()
        ultimo.current = masNuevo ?? ''
        setDatos(d)
      })
      .catch(() => {})
  }, [onNuevos])

  useEffect(() => {
    cargar()
    const intervalo = setInterval(cargar, CADA_MS)
    const alVolver = () => document.visibilityState === 'visible' && cargar()
    document.addEventListener('visibilitychange', alVolver)
    return () => {
      clearInterval(intervalo)
      document.removeEventListener('visibilitychange', alVolver)
    }
  }, [cargar, cambios])

  // se cierra al tocar afuera o con Esc
  useEffect(() => {
    if (!abierto) return
    const afuera = (e) => caja.current && !caja.current.contains(e.target) && setAbierto(false)
    const tecla = (e) => e.key === 'Escape' && setAbierto(false)
    document.addEventListener('mousedown', afuera)
    document.addEventListener('keydown', tecla)
    return () => {
      document.removeEventListener('mousedown', afuera)
      document.removeEventListener('keydown', tecla)
    }
  }, [abierto])

  async function marcar(ids) {
    setDatos((d) => ({
      noLeidas: ids ? Math.max(0, d.noLeidas - d.avisos.filter((a) => ids.includes(a.id) && !a.leida).length) : 0,
      avisos: d.avisos.map((a) => (!ids || ids.includes(a.id) ? { ...a, leida: true } : a)),
    }))
    try {
      const r = await apiFetch('/api/notificaciones/leidas', { method: 'POST', body: JSON.stringify(ids ? { ids } : {}) })
      setDatos((d) => ({ ...d, noLeidas: r.noLeidas }))
    } catch {
      cargar()
    }
  }

  function abrir(aviso) {
    if (!aviso.leida) marcar([aviso.id])
    setAbierto(false)
    if (aviso.lead_id) onAbrirLead(aviso.lead_id)
    else if (aviso.tipo === 'importados') onVerLeads()
  }

  const { noLeidas, avisos } = datos

  return (
    <div ref={caja} className="relative">
      <button
        onClick={() => setAbierto((a) => !a)}
        title="Avisos"
        aria-label={noLeidas ? `Avisos: ${noLeidas} sin leer` : 'Avisos'}
        aria-expanded={abierto}
        className="relative w-7 h-7 rounded-md border border-border-secondary bg-bg-secondary text-text-secondary hover:text-text-primary flex items-center justify-center"
      >
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
          <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
        </svg>
        {noLeidas > 0 && (
          <span className="absolute -top-1.5 -right-1.5 min-w-4 h-4 px-1 rounded-full bg-accent text-white text-[9px] font-semibold flex items-center justify-center">
            {noLeidas > 9 ? '9+' : noLeidas}
          </span>
        )}
      </button>

      {abierto && (
        <div className="absolute right-0 top-9 w-80 max-w-[calc(100vw-2rem)] bg-bg-primary border border-border-secondary rounded-(--radius-lg) shadow-lg z-30 overflow-hidden">
          <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-border-tertiary">
            <span className="text-xs font-semibold text-text-primary">Avisos</span>
            {noLeidas > 0 && (
              <button onClick={() => marcar()} className="text-[11px] text-accent hover:underline">
                Marcar todo como leído
              </button>
            )}
          </div>
          <div className="max-h-96 overflow-y-auto">
            {avisos.length === 0 && (
              <p className="px-3.5 py-6 text-center text-xs text-text-tertiary">
                Cuando te asignen un contacto o alguien escriba en uno tuyo, te avisamos acá.
              </p>
            )}
            {avisos.map((a) => (
              <button
                key={a.id}
                onClick={() => abrir(a)}
                className={`w-full text-left flex gap-2.5 px-3.5 py-2.5 border-b border-border-tertiary last:border-b-0 hover:bg-bg-secondary ${
                  a.leida ? '' : 'bg-accent/[0.06]'
                }`}
              >
                <span className={`mt-1.5 w-1.5 h-1.5 rounded-full shrink-0 ${a.leida ? 'bg-transparent' : 'bg-accent'}`} />
                <span className="min-w-0">
                  <span className="block text-xs text-text-primary">{titulo(a)}</span>
                  <span className="block text-xs text-text-secondary mt-0.5 line-clamp-2">{a.texto}</span>
                  <span className="block text-[10px] text-text-tertiary mt-1">{haceCuanto(a.created_at)}</span>
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
