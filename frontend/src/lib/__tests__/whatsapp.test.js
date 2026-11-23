import { describe, expect, it } from 'vitest'
import { numeroWhatsApp } from '../formato'
import { enlaceWhatsApp } from '../plantillas'

describe('número de WhatsApp', () => {
  it('arma el celular argentino en cualquier formato habitual', () => {
    for (const t of [
      '11 4123 4567',
      '011 4123-4567',
      '(011) 4123-4567',
      '+54 9 11 4123 4567',
      '+54 11 4123 4567',
      '5491141234567',
      '541141234567',
    ])
      expect(numeroWhatsApp(t), t).toBe('5491141234567')
  })

  it('saca el 15 de los celulares, también con códigos de área del interior', () => {
    expect(numeroWhatsApp('011 15 4123 4567')).toBe('5491141234567')
    expect(numeroWhatsApp('0351 15 512 3456')).toBe('5493515123456')
    expect(numeroWhatsApp('02954 15 41 2345')).toBe('5492954412345')
  })

  it('deja como está un número de otro país escrito con +', () => {
    expect(numeroWhatsApp('+598 99 123 456')).toBe('59899123456')
    expect(numeroWhatsApp('0034 612 345 678')).toBe('34612345678')
  })

  it('no inventa un número si falta el código de área o está vacío', () => {
    expect(numeroWhatsApp('15 4123 4567')).toBeNull()
    expect(numeroWhatsApp('4123-4567')).toBeNull()
    expect(numeroWhatsApp('')).toBeNull()
    expect(numeroWhatsApp(null)).toBeNull()
  })
})

describe('enlace de WhatsApp', () => {
  it('sin número no hay enlace (nunca wa.me/null)', () => {
    expect(enlaceWhatsApp(null, 'Hola')).toBeNull()
    expect(enlaceWhatsApp(numeroWhatsApp('4123-4567'), 'Hola')).toBeNull()
  })

  it('codifica el mensaje con acentos, saltos de línea y símbolos', () => {
    expect(enlaceWhatsApp('5491141234567', 'Hola María!\n¿Cómo estás? 50% & más')).toBe(
      'https://wa.me/5491141234567?text=Hola%20Mar%C3%ADa!%0A%C2%BFC%C3%B3mo%20est%C3%A1s%3F%2050%25%20%26%20m%C3%A1s',
    )
  })
})
