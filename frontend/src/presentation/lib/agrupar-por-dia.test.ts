import { describe, expect, it } from 'vitest'

import { agruparPorDia, tituloDoDia } from './agrupar-por-dia'

const HOJE = new Date(2026, 10, 26, 15, 0)

describe('tituloDoDia', () => {
  it('diz hoje, ontem ou o dia da semana, sem "-feira"', () => {
    expect(tituloDoDia(new Date(2026, 10, 26, 8), HOJE)).toBe('Hoje · quinta, 26 de novembro')
    expect(tituloDoDia(new Date(2026, 10, 25, 23), HOJE)).toBe('Ontem · quarta, 25 de novembro')
    expect(tituloDoDia(new Date(2026, 10, 21), HOJE)).toBe('sábado, 21 de novembro')
    expect(tituloDoDia(new Date(2025, 11, 31), HOJE)).toBe('quarta, 31 de dezembro de 2025')
  })
})

describe('agruparPorDia', () => {
  it('junta os seguidos do mesmo dia, na ordem da lista', () => {
    const itens = [
      { id: 'a', em: new Date(2026, 10, 26, 10) },
      { id: 'b', em: new Date(2026, 10, 26, 8) },
      { id: 'c', em: new Date(2026, 10, 21) },
    ]
    const grupos = agruparPorDia(itens, (item) => item.em, HOJE)
    expect(grupos.map((g) => [g.chave, g.itens.map((i) => i.id)])).toEqual([
      ['2026-11-26', ['a', 'b']],
      ['2026-11-21', ['c']],
    ])
    expect(agruparPorDia([], (item: { em: Date }) => item.em, HOJE)).toEqual([])
  })
})
