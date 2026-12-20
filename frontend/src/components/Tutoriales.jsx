// Muestra el tutorial de la pantalla abierta (o de la tarjeta de un contacto) si la persona todavía no lo
// vio: oscurece la pantalla, ilumina cada elemento y explica para qué sirve. En los pasos interactivos
// espera a que toque el botón iluminado y sigue explicando lo que se abrió. Al terminarlo o cerrarlo,
// queda marcado como visto.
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

// pasa los pasos de lib/tutoriales al formato de driver.js
function armarPasos(pasos) {
  return pasos.map((p, i) => {
    const anterior = pasos[i - 1]
    const paso = {
      element: p.despues ? `[data-tour="${p.elemento}"]` : p.elemento ? () => visible(p.elemento) : undefined,
      popover: { title: p.titulo, description: p.texto },
    }
    if (p.tocar) {
      // sin "Siguiente": avanza cuando toca el botón iluminado
      paso.advanceOn = 'click'
      paso.disableActiveInteraction = false
      paso.popover.showButtons = i === 0 ? ['close'] : ['previous', 'close']
    }
    if (p.despues && p.tocar && anterior?.tocar) paso.popover.showButtons = ['close']
    if (p.despues) {
      // lo que se abrió se puede usar mientras se explica (escribir en los campos, por ejemplo)
      paso.disableActiveInteraction = false
      // volver atrás no cierra lo que se abrió, así que desde el primero no se vuelve
      if (anterior?.tocar && !p.tocar) paso.popover.showButtons = ['next', 'close']
    }
    return paso
  })
}

export default function Tutoriales({ vista, tarjetaAbierta, rol, vistos, listo, onVisto }) {
  const terminos = useTerminos()
  const activo = useRef(null)
  const clave = tarjetaAbierta ? 'tarjeta' : claveDeVista(vista)
  const pendiente = listo && clave && !vistos.includes(clave)

  // arranca el tutorial cuando la pantalla terminó de cargar
  useEffect(() => {
    if (!pendiente || activo.current) return
    const pasos = pasosDe(clave, rol, terminos)
    if (!pasos.length) return
    let cancelado = false

    // espera a que estén los elementos de la pantalla (hasta 5 segundos); los que aparecen
    // después de tocar algo no se esperan
    const deEntrada = pasos.filter((p) => p.elemento && !p.despues)
    const inicio = Date.now()
    const revisar = setInterval(() => {
      const listos = deEntrada.filter((p) => visible(p.elemento)).length
      if (listos < deEntrada.length && Date.now() - inicio < 5000) return
      clearInterval(revisar)
      if (cancelado || activo.current) return

      // los pasos cuyo elemento no está (por ejemplo, el filtro si el equipo tiene una sola persona) se saltean
      // (y si falta un botón para tocar, también lo que se iba a explicar después de tocarlo)
      let falta = false
      const disponibles = pasos.filter((p) => {
        if (p.despues) return !falta
        falta = !!p.elemento && !visible(p.elemento)
        return !falta
      })
      const pasosDriver = armarPasos(disponibles)
      let marcado = false
      const marcar = () => {
        if (marcado) return
        marcado = true
        onVisto(clave)
      }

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
        // lo que aparece después de tocar algo puede tardar un poco en dibujarse
        waitForElement: 4000,
        // mientras se explica, la pantalla no se toca (salvo en los pasos interactivos)
        disableActiveInteraction: true,
        // llegar al último paso ya cuenta como visto (por ejemplo, si guarda el contacto y la ventana se cierra)
        onHighlighted: (_elemento, _paso, { index }) => {
          if (index === pasosDriver.length - 1) marcar()
        },
        onDestroyed: (_elemento, _paso, { reason }) => {
          activo.current = null
          // si se cerró porque se cambió de pantalla, se vuelve a mostrar la próxima vez
          if (reason !== 'api') marcar()
        },
      })
      activo.current = tour
      tour.drive()
    }, 250)

    return () => {
      cancelado = true
      clearInterval(revisar)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendiente, clave, rol])

  // al cambiar de pantalla (o cerrar la tarjeta), el tutorial que estaba abierto se cierra
  useEffect(
    () => () => {
      activo.current?.destroy()
      activo.current = null
    },
    [clave],
  )

  return null
}
