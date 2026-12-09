import { describe, expect, it } from 'vitest'

import { cpfValido, soDigitos, telefoneValido } from './documentos'

describe('documentos', () => {
  it('soDigitos tira pontuação e espaços', () => {
    expect(soDigitos(' 123.456.789-09 ')).toBe('12345678909')
    expect(soDigitos(undefined)).toBe('')
  })

  it('cpfValido confere os dígitos verificadores, com ou sem pontuação', () => {
    expect(cpfValido('529.982.247-25')).toBe(true)
    expect(cpfValido('52998224725')).toBe(true)
    expect(cpfValido('529.982.247-24')).toBe(false)
    expect(cpfValido('111.111.111-11')).toBe(false)
    expect(cpfValido('1234567')).toBe(false)
  })

  it('telefoneValido aceita fixo e celular com DDD', () => {
    expect(telefoneValido('(81) 99876-1234')).toBe(true)
    expect(telefoneValido('(81) 3456-7890')).toBe(true)
    expect(telefoneValido('99876-1234')).toBe(false)
  })
})
