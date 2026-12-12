import { describe, expect, it, vi } from 'vitest'

import type { RepositorioPrestacoes } from '@/application/portas/repositorio-financeiro'

import { diasNoPeriodo, GerenciarPrestacoes, problemaDoPeriodo } from './financeiro'

describe('período dos relatórios', () => {
  it('conta os dias incluindo as duas pontas', () => {
    expect(diasNoPeriodo(new Date(2026, 0, 1), new Date(2026, 0, 1))).toBe(1)
    expect(diasNoPeriodo(new Date(2026, 0, 1), new Date(2026, 11, 31))).toBe(365)
  })

  it('recusa período invertido e maior que 366 dias', () => {
    expect(problemaDoPeriodo(new Date(2026, 1, 2), new Date(2026, 1, 1))).toMatch(/anterior/)
    expect(problemaDoPeriodo(new Date(2025, 0, 1), new Date(2026, 1, 1))).toMatch(/366/)
    expect(problemaDoPeriodo(new Date(2026, 0, 1), new Date(2026, 0, 31))).toBeUndefined()
  })
})

describe('GerenciarPrestacoes', () => {
  it('envia só os talões com folhas e recusa prestação vazia', async () => {
    const registrar = vi.fn().mockResolvedValue([])
    const casos = new GerenciarPrestacoes({ registrar } as unknown as RepositorioPrestacoes)
    await casos.registrar({
      agenteId: 'a',
      itens: [
        { talaoId: 't1', quantidadeFolhas: 3, finalizaTalao: false },
        { talaoId: 't2', quantidadeFolhas: 0, finalizaTalao: false },
      ],
    })
    expect(registrar.mock.calls[0]?.[0].itens).toEqual([
      { talaoId: 't1', quantidadeFolhas: 3, finalizaTalao: false },
    ])
    expect(() =>
      casos.registrar({
        agenteId: 'a',
        itens: [{ talaoId: 't1', quantidadeFolhas: 0, finalizaTalao: false }],
      }),
    ).toThrow(/ao menos um talão/)
  })

  it('corrige excluindo a prestação (não existe estorno)', async () => {
    const excluir = vi.fn().mockResolvedValue(undefined)
    const casos = new GerenciarPrestacoes({ excluir } as unknown as RepositorioPrestacoes)
    await casos.excluir('p1')
    expect(excluir).toHaveBeenCalledWith('p1')
    expect('estornar' in casos).toBe(false)
  })
})
