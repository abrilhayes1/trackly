import { describe, it, expect } from 'vitest'
import { haceCuanto } from '../formato'

describe('haceCuanto', () => {
  const ahora = new Date('2026-12-21T15:00:00Z')
  const antes = (min) => new Date(ahora - min * 60000).toISOString()

  it('dice cuánto pasó desde un aviso', () => {
    expect(haceCuanto(antes(0.5), ahora)).toBe('recién')
    expect(haceCuanto(antes(5), ahora)).toBe('hace 5 min')
    expect(haceCuanto(antes(180), ahora)).toBe('hace 3 h')
    expect(haceCuanto(antes(26 * 60), ahora)).toBe('ayer')
    expect(haceCuanto(antes(4 * 24 * 60), ahora)).toBe('hace 4 días')
    expect(haceCuanto(antes(20 * 24 * 60), ahora)).toMatch(/1 dic/)
  })
})
