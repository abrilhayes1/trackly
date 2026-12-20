// Muestra el tutorial de la pantalla abierta si la persona todavía no lo vio: oscurece la pantalla,
// ilumina cada elemento y explica para qué sirve. Al terminarlo o cerrarlo, queda marcado como visto.
import { useEffect, useRef } from 'react'
import { driver } from 'driver.js'
import 'driver.js/dist/driver.css'
import { claveDeVista, pasosDe } from '../lib/tutoriales'
import { useTerminos } from '../lib/configEquipo'

// un elemento sirve si está en pantalla (Mis leads queda montada pero oculta en las otras pantallas)
function visible(nombre) {
  const elementos = document.querySelectorAll(`[data-tour="${nombre}"]`)
  return [...elementos].find((e) => e.getClientRects().length > 0) || null
}

export default function Tutoriales({ vista, rol, vistos, listo, onVisto }) {
  const terminos = useTerminos()
  const activo = useRef(null)
  const clave = claveDeVista(vista)
  const pendiente = listo && clave && !vistos.includes(clave)

  useEffect(() => {
    if (!pendiente) return
    const pasos = pasosDe(clave, rol, terminos)
    if (!pasos.length) return
    let cancelado = false

    // espera a que la pantalla termine de cargar (hasta 5 segundos) antes de arrancar
    const conElemento = pasos.filter((p) => p.elemento)
    const inicio = Date.now()
    const revisar = setInterval(() => {
      const listos = conElemento.filter((p) => visible(p.elemento)).length
      if (listos < conElemento.length && Date.now() - inicio < 5000) return
      clearInterval(revisar)
      if (cancelado) return

      // los pasos cuyo elemento no está (por ejemplo, el filtro si el equipo tiene una sola persona) se saltean
      const pasosDriver = pasos
        .filter((p) => !p.elemento || visible(p.elemento))
        .map((p) => ({
          element: p.elemento ? () => visible(p.elemento) : undefined,
          popover: { title: p.titulo, description: p.texto },
        }))

      const tour = driver({
        steps: pasosDriver,
        showProgress: pasosDriver.length > 1,
        progressText: '{{current}} de {{total}}',
        nextBtnText: 'Siguiente',
        prevBtnText: 'Anterior',
        doneBtnText: pasosDriver.length > 1 ? 'Listo' : 'Entendido',
        closeBtnLabel: 'Cerrar tutorial',
        popoverClass: 'tutorial-trackly',
        overlayOpacity: 0.55,
        stagePadding: 6,
        stageRadius: 8,
        // mientras se explica, la pantalla no se toca (se evita abrir algo sin querer)
        disableActiveInteraction: true,
        onDestroyed: (_elemento, _paso, { reason }) => {
          activo.current = null
          // si se cerró porque se cambió de pantalla, se vuelve a mostrar la próxima vez
          if (reason !== 'api') onVisto(clave)
        },
      })
      activo.current = tour
      tour.drive()
    }, 250)

    return () => {
      cancelado = true
      clearInterval(revisar)
      activo.current?.destroy()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendiente, clave, rol])

  return null
}
