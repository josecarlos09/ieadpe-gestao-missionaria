import { describe, expect, it } from 'vitest'

import { saudacaoDoHorario } from './saudacao'

const as = (hora: number) => new Date(2026, 10, 26, hora, 30)

describe('saudação', () => {
  it('muda com a hora do dia', () => {
    expect(saudacaoDoHorario(as(5))).toBe('Bom dia')
    expect(saudacaoDoHorario(as(11))).toBe('Bom dia')
    expect(saudacaoDoHorario(as(12))).toBe('Boa tarde')
    expect(saudacaoDoHorario(as(17))).toBe('Boa tarde')
    expect(saudacaoDoHorario(as(18))).toBe('Boa noite')
    expect(saudacaoDoHorario(as(2))).toBe('Boa noite')
  })
})
