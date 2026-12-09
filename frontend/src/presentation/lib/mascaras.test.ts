import { describe, expect, it } from 'vitest'

import { formatarCpf, formatarTelefone, mascararCpf, mascararTelefone } from './mascaras'

describe('máscaras', () => {
  it('CPF vai ganhando pontuação enquanto se digita', () => {
    expect(mascararCpf('529')).toBe('529')
    expect(mascararCpf('5299')).toBe('529.9')
    expect(mascararCpf('5299822')).toBe('529.982.2')
    expect(mascararCpf('52998224725999')).toBe('529.982.247-25')
  })

  it('telefone: celular com 9 dígitos, fixo com 8', () => {
    expect(mascararTelefone('8')).toBe('(8')
    expect(mascararTelefone('81998')).toBe('(81) 998')
    expect(mascararTelefone('81998761234')).toBe('(81) 99876-1234')
    expect(mascararTelefone('8134567890')).toBe('(81) 3456-7890')
  })

  it('formatar mostra completo com pontuação e deixa o resto como veio', () => {
    expect(formatarCpf('52998224725')).toBe('529.982.247-25')
    expect(formatarCpf('123')).toBe('123')
    expect(formatarTelefone('81998761234')).toBe('(81) 99876-1234')
    expect(formatarTelefone(undefined)).toBeUndefined()
  })
})
