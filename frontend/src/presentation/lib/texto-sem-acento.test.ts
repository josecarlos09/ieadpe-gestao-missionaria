import { describe, expect, it } from 'vitest'

import { contemPalavras, semAcento } from './texto-sem-acento'

describe('pesquisa sem acento', () => {
  it.each([
    ['José Carlos Pereira', 'jose carlos'],
    ['José Carlos Pereira', 'JOSÉ CARLOS'],
    ['João Pedro Silva', 'joao pedro'],
    ['Maria Oliveira', 'maria'],
    ['José Carlos Pereira', 'carlos pereira'],
  ])('"%s" é encontrado por "%s"', (texto, busca) => {
    expect(contemPalavras(texto, busca)).toBe(true)
  })

  it('todas as palavras precisam aparecer', () => {
    expect(contemPalavras('José Carlos Pereira', 'jose joao')).toBe(false)
  })

  it('normaliza acentos e cedilha', () => {
    expect(semAcento('Conceição ÁVILA')).toBe('conceicao avila')
  })
})
