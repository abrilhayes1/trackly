// Sesión y datos del equipo, compartidos por todas las pantallas: el perfil (/api/me), la
// configuración del equipo, la lista de trabajo (activos y vencidos) y la agenda de hoy.
// El líder elige de quién ver Mis leads, Alertas y Agenda: todo el equipo, él o una persona (RF30).
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { supabase } from './supabase'
import { apiFetch } from './api'
import { TODO_EL_EQUIPO, estaActivo, fechaLocal } from './compartido'
import { PREFERENCIAS_INICIALES, guardarPreferencias, leerPreferencias } from './preferencias'

const SesionContext = createContext(null)
export const useSesion = () => useContext(SesionContext)

export function SesionProvider({ children }) {
  const [sesion, setSesion] = useState(undefined) // undefined = todavía leyendo la guardada
  const [perfil, setPerfil] = useState(null)
  // { equipo } si el líder lo desactivó
  const [desactivado, setDesactivado] = useState(null)
  const [config, setConfig] = useState(null)
  const [leads, setLeads] = useState([])
  const [agenda, setAgenda] = useState([])
  const [cargando, setCargando] = useState(false)
  const [error, setError] = useState(null)
  // leads abiertos desde el buscador que no están en la lista de trabajo (por ejemplo, ya cerrados)
  const [otros, setOtros] = useState({})
  const [preferencias, setPreferencias] = useState(PREFERENCIAS_INICIALES)
  // personas activas del equipo, para que el líder elija de quién ver
  const [miembros, setMiembros] = useState([])

  useEffect(() => {
    leerPreferencias().then(setPreferencias)
  }, [])

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSesion(data.session ?? null))
    const { data } = supabase.auth.onAuthStateChange((_evento, nueva) => setSesion(nueva ?? null))
    return () => data.subscription.unsubscribe()
  }, [])

  const userId = sesion?.user?.id
  const esLider = perfil?.rol === 'lider'
  const elegido = preferencias.verAsesor || TODO_EL_EQUIPO
  // si la persona elegida ya no está en el equipo, se ve todo el equipo
  const valido = elegido === TODO_EL_EQUIPO || elegido === userId || miembros.some((m) => m.id === elegido)
  const asesor = !esLider ? userId : valido ? elegido : TODO_EL_EQUIPO

  // la agenda de hoy es la de quien se está viendo
  const verRef = useRef({ asesor, userId })
  verRef.current = { asesor, userId }
  const urlAgenda = () => {
    const { asesor: quien, userId: yo } = verRef.current
    return `/api/recordatorios?fecha=${fechaLocal()}${quien && quien !== yo ? `&asesor=${encodeURIComponent(quien)}` : ''}`
  }

  const recargar = useCallback(async () => {
    setCargando(true)
    const pedida = urlAgenda()
    try {
      const pedidos = await Promise.allSettled([
        apiFetch('/api/me'),
        apiFetch('/api/config'),
        apiFetch('/api/leads?estado=activo,vencido'),
        apiFetch(pedida),
      ])
      const yo = pedidos[0].status === 'fulfilled' ? pedidos[0].value : null
      // el líder lo desactivó: no hay equipo que mostrar (los otros pedidos no importan)
      if (yo?.desactivado) {
        setDesactivado(yo)
        setPerfil(null)
        setConfig(null)
        setLeads([])
        setAgenda([])
        setError(null)
        return
      }
      const fallido = pedidos.find((p) => p.status === 'rejected')
      if (fallido) throw fallido.reason
      const [, conf, lista, recordatorios] = pedidos.map((p) => p.value)
      setDesactivado(null)
      setPerfil(yo)
      setConfig(conf)
      setLeads(lista)
      // si mientras tanto cambió de quién se ve, esa agenda ya no sirve (la pide el efecto de abajo)
      if (pedida === urlAgenda()) setAgenda(recordatorios)
      setError(null)
    } catch (e) {
      setError(e.message)
    } finally {
      setCargando(false)
    }
  }, [])

  useEffect(() => {
    if (!userId) {
      setPerfil(null)
      setDesactivado(null)
      setLeads([])
      return
    }
    recargar()
  }, [userId, recargar])

  useEffect(() => {
    if (!esLider) return setMiembros([])
    apiFetch('/api/config/equipo')
      .then((e) => setMiembros((e.miembros || []).filter(estaActivo)))
      .catch(() => setMiembros([]))
  }, [esLider, userId])

  // al cambiar de quién ver, se pide la agenda de hoy de esa persona (o del equipo)
  useEffect(() => {
    if (!userId || !asesor) return
    const pedida = urlAgenda()
    apiFetch(pedida)
      .then((r) => pedida === urlAgenda() && setAgenda(r))
      .catch(() => {})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [asesor])

  function cambiarPreferencias(cambios) {
    const nuevas = { ...preferencias, ...cambios }
    setPreferencias(nuevas)
    guardarPreferencias(nuevas)
  }

  const valor = {
    sesion,
    userId,
    perfil,
    desactivado,
    config,
    leads,
    agenda,
    cargando,
    error,
    recargar,
    // cambia un lead en la lista sin volver a pedir todo (después de editarlo)
    actualizarLead: (id, cambios) => {
      setLeads((actuales) => actuales.map((l) => (l.id === id ? { ...l, ...cambios } : l)))
      setOtros((actuales) => (actuales[id] ? { ...actuales, [id]: { ...actuales[id], ...cambios } } : actuales))
    },
    buscarLead: (id) => leads.find((l) => l.id === id) || otros[id],
    recordarLead: (lead) => setOtros((actuales) => ({ ...actuales, [lead.id]: lead })),
    cerrarSesion: () => supabase.auth.signOut(),
    // de quién se ve Mis leads, Alertas y Agenda (para un asesor, siempre lo suyo)
    ver: {
      esLider,
      asesor,
      miembros,
      verOtros: esLider && asesor !== userId,
      elegir: (valor) => cambiarPreferencias({ verAsesor: valor }),
      nombreDe: (id) => (id === userId ? 'Vos' : miembros.find((m) => m.id === id)?.nombre || 'Otro asesor'),
    },
    preferencias,
    cambiarPreferencias,
    agregarLead: (lead) => setLeads((actuales) => [lead, ...actuales]),
  }
  return <SesionContext.Provider value={valor}>{children}</SesionContext.Provider>
}
