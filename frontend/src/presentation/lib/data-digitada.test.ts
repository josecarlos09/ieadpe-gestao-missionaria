import { describe, expect, it } from 'vitest'

import { lerDataDigitada, paraDataDigitada } from './data-digitada'

describe('data digitada', () => {
  it('ida e volta sem mudar o dia (sem fuso)', () => {
    const data = new Date(2026, 10, 20)
    expect(paraDataDigitada(data)).toBe('2026-11-20')
    const lida = lerDataDigitada('2026-11-20')
    expect([lida?.getFullYear(), lida?.getMonth(), lida?.getDate()]).toEqual([2026, 10, 20])
  })

  it('recusa vazio e data inexistente', () => {
    expect(lerDataDigitada('')).toBeNull()
    expect(lerDataDigitada('2026-02-31')).toBeNull()
  })
})
