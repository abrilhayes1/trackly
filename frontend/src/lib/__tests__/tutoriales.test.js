import { describe, expect, it } from 'vitest'
import { claveDeVista, pasosDe, unirVistos } from '../tutoriales'
import { VISTAS } from '../navegacion'

describe('tutoriales', () => {
  it('cada pantalla del menú tiene su tutorial y Mis leads abre el de entrada', () => {
    for (const vista of VISTAS) expect(pasosDe(claveDeVista(vista), 'lider').length).toBeGreaterThan(0)
    expect(claveDeVista('leads')).toBe('inicio')
    expect(claveDeVista('exitosos')).toBe(claveDeVista('perdidos'))
    expect(claveDeVista('otra')).toBe(null)
  })

  it('al asesor no le muestra los pasos del líder', () => {
    const asesor = pasosDe('inicio', 'asesor')
    const lider = pasosDe('inicio', 'lider')
    expect(lider.length).toBeGreaterThan(asesor.length)
    expect(asesor.some((p) => p.elemento === 'filtro-asesor' || p.elemento === 'menu-equipo')).toBe(false)
    expect(lider.some((p) => p.elemento === 'filtro-asesor')).toBe(true)
  })

  it('el de entrada es corto y nombra las funciones principales', () => {
    const pasos = pasosDe('inicio', 'asesor')
    expect(pasos.filter((p) => !p.despues).length).toBeLessThanOrEqual(9)
    expect(pasos.map((p) => p.elemento)).toEqual(expect.arrayContaining(['tarjetas', 'importar', 'lead-nuevo', 'buscador', 'menu-perfil']))
  })

  it('los pasos interactivos esperan el toque y siguen con lo que se abre', () => {
    for (const clave of ['inicio', 'agenda', 'estadisticas', 'archivo']) {
      const pasos = pasosDe(clave, 'lider')
      const i = pasos.findIndex((p) => p.tocar)
      expect(i).toBeGreaterThan(-1)
      // después de tocar vienen pasos de lo que se abrió, y nada antes depende de eso
      expect(pasos[i + 1]?.despues).toBe(true)
      expect(pasos.slice(0, i).some((p) => p.despues)).toBe(false)
    }
    expect(pasosDe('tarjeta', 'asesor').length).toBeGreaterThan(3)
  })

  it('usa el nombre que el equipo le da a sus contactos', () => {
    const textos = pasosDe('inicio', 'asesor', { uno: 'paciente', varios: 'pacientes' })
      .map((p) => `${p.titulo} ${p.texto}`)
      .join(' ')
    expect(textos).toContain('pacientes')
    expect(textos).not.toMatch(/\bleads?\b/)
  })

  it('une los vistos del perfil y del navegador sin repetir', () => {
    expect(unirVistos(['inicio'], ['inicio', 'agenda'], undefined)).toEqual(['inicio', 'agenda'])
    expect(unirVistos(undefined, null)).toEqual([])
  })
})
