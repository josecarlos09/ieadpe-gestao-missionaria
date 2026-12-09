import { describe, expect, it, vi } from 'vitest'

import { ArmazenamentoSessaoNavegador } from './armazenamento-sessao-navegador'

const sessao = {
  token: 'tk',
  usuario: { id: 'u1', login: 'maria', nome: 'maria', perfil: 'COORDENACAO' as const },
}

describe('ArmazenamentoSessaoNavegador', () => {
  it('salva, recupera após "recarregar" e avisa quem observa', () => {
    const armazenamento = new ArmazenamentoSessaoNavegador(window.sessionStorage)
    const ouvinte = vi.fn()
    armazenamento.observar(ouvinte)

    armazenamento.salvar(sessao)

    expect(ouvinte).toHaveBeenCalledWith(sessao)
    expect(new ArmazenamentoSessaoNavegador(window.sessionStorage).obter()).toEqual(sessao)
  })

  it('limpa a sessão e avisa com null', () => {
    const armazenamento = new ArmazenamentoSessaoNavegador(window.sessionStorage)
    armazenamento.salvar(sessao)
    const ouvinte = vi.fn()
    armazenamento.observar(ouvinte)

    armazenamento.limpar()

    expect(armazenamento.obter()).toBeNull()
    expect(ouvinte).toHaveBeenCalledWith(null)
  })

  it('ignora conteúdo inválido no storage (ex.: perfil desconhecido)', () => {
    window.sessionStorage.setItem(
      'missoes:sessao',
      JSON.stringify({
        token: 'tk',
        usuario: { id: 'u', login: 'x', nome: 'x', perfil: 'GERENTE' },
      }),
    )
    expect(new ArmazenamentoSessaoNavegador(window.sessionStorage).obter()).toBeNull()
  })
})
