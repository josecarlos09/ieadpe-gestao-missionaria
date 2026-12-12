import { describe, expect, it, vi } from 'vitest'

import type {
  RepositorioCadastrosApoio,
  RepositorioTaloes,
} from '@/application/portas/repositorio-gestao'

import { expandirNumeros, GerenciarCadastrosApoio, GerenciarTaloes } from './gestao'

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

describe('GerenciarCadastrosApoio.todos', () => {
  it('junta todas as páginas da API', async () => {
    const item = (id: string) => ({ id, nome: id, ativo: true, versao: 0 })
    const listar = vi.fn((_t: string, _f: unknown, p: { pagina: number }) =>
      Promise.resolve({
        itens: p.pagina === 0 ? [item('a'), item('b')] : [item('c')],
        numero: p.pagina,
        tamanho: 20,
        totalItens: 3,
        totalPaginas: 2,
      }),
    )
    const casos = new GerenciarCadastrosApoio({ listar } as unknown as RepositorioCadastrosApoio)
    expect((await casos.todos('areas', true)).map((i) => i.id)).toEqual(['a', 'b', 'c'])
    expect(listar).toHaveBeenCalledWith(
      'areas',
      { ativo: true },
      expect.objectContaining({ pagina: 1 }),
    )
  })
  it('sugerir pede só a primeira página, limitada, com o texto aparado e o sinal de cancelamento', async () => {
    const listar = vi
      .fn()
      .mockResolvedValue({ itens: [], numero: 0, tamanho: 8, totalItens: 0, totalPaginas: 0 })
    const casos = new GerenciarCadastrosApoio({ listar } as unknown as RepositorioCadastrosApoio)
    const sinal = new AbortController().signal
    await casos.sugerir('congregacoes', '  vila   kennedy ', 8, sinal)
    expect(listar).toHaveBeenCalledWith(
      'congregacoes',
      { nome: 'vila kennedy' },
      { pagina: 0, tamanho: 8, ordenarPor: 'nome', direcao: 'asc' },
      sinal,
    )
  })
})
