import { describe, expect, it } from 'vitest'

import { lerValorDigitado, paraValorDigitado } from './valor-digitado'

describe('lerValorDigitado', () => {
  it.each([
    ['80', 80],
    ['80,5', 80.5],
    ['1.234,56', 1234.56],
    ['R$ 379,80', 379.8],
    ['80.5', 80.5],
    ['1.234', 1234],
    ['0,10', 0.1],
  ])('lê "%s" como %d', (texto, esperado) => {
    expect(lerValorDigitado(texto)).toBe(esperado)
  })

  it.each(['', 'abc', '1,2,3', '10,123', '-5'])('recusa "%s"', (texto) => {
    expect(lerValorDigitado(texto)).toBeNull()
  })
})

describe('paraValorDigitado', () => {
  it('escreve com vírgula e dois decimais', () => {
    expect(paraValorDigitado(379.8)).toBe('379,80')
  })
})
