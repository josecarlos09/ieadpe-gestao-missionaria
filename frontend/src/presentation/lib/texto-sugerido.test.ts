import { describe, expect, it } from 'vitest'

import { normalizarSugerido } from './texto-sugerido'

describe('normalizarSugerido', () => {
  const sugestoes = ['Aluguel', 'Compra de alimentos', 'PIX', 'Cartão']

  it('a sugestão escrita de outro jeito vira a sugestão', () => {
    expect(normalizarSugerido('  aluguel ', sugestoes)).toBe('Aluguel')
    expect(normalizarSugerido('compra  de ALIMENTOS', sugestoes)).toBe('Compra de alimentos')
    expect(normalizarSugerido('cartao', sugestoes)).toBe('Cartão')
    expect(normalizarSugerido('pix', sugestoes)).toBe('PIX')
  })

  it('texto novo só é aparado', () => {
    expect(normalizarSugerido('  Conta de água  ', sugestoes)).toBe('Conta de água')
    expect(normalizarSugerido('', sugestoes)).toBe('')
  })
})
