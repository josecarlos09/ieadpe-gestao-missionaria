import { describe, expect, it, vi } from 'vitest'

import type { RepositorioTaloes } from '@/application/portas/repositorio-gestao'

import { expandirNumeros, GerenciarTaloes } from './gestao'

describe('expandirNumeros', () => {
  it('aceita lista e faixas, mantendo zeros à esquerda e sem repetir', () => {
    expect(expandirNumeros('101, 102; 0105-0107 102')).toEqual([
      '101',
      '102',
      '0105',
      '0106',
      '0107',
    ])
  })

  it('recusa faixa invertida, faixa enorme e texto inválido', () => {
    expect(() => expandirNumeros('10-5')).toThrow('invertida')
    expect(() => expandirNumeros('1-500')).toThrow('200')
    expect(() => expandirNumeros('12/3')).toThrow('não é um número')
    expect(() => expandirNumeros('  ')).toThrow('ao menos um')
  })
})

describe('GerenciarTaloes.cadastrarEmLote', () => {
  it('grava cada número e informa os que falharam sem parar no primeiro erro', async () => {
    const cadastrar = vi.fn((dados: { numero: string }) =>
      dados.numero === '2' ? Promise.reject(new Error('duplicado')) : Promise.resolve({}),
    )
    const casos = new GerenciarTaloes({ cadastrar } as unknown as RepositorioTaloes)
    const resultado = await casos.cadastrarEmLote(['1', '2', '3'], { valorFace: 10 })
    expect(resultado.criados).toEqual(['1', '3'])
    expect(resultado.falhas).toHaveLength(1)
    expect(resultado.falhas[0]?.numero).toBe('2')
    expect(cadastrar).toHaveBeenCalledTimes(3)
  })
})
