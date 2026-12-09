import { describe, expect, it, vi } from 'vitest'

import type { ArmazenamentoSessao, Sessao } from '@/application/portas/armazenamento-sessao'

import { Sair } from './sair'

function armazenamentoCom(sessao: Sessao | null): ArmazenamentoSessao {
  let atual = sessao
  return {
    obter: () => atual,
    salvar: (nova) => {
      atual = nova
    },
    limpar: vi.fn(() => {
      atual = null
    }),
    observar: () => () => undefined,
  }
}

const SESSAO: Sessao = {
  token: 'tok-1',
  usuario: { id: 'u1', login: 'ana', nome: 'ana', perfil: 'AGENTE' },
}

describe('Sair', () => {
  it('limpa a sessão local na hora e avisa a API com o token que estava em uso', async () => {
    const armazenamento = armazenamentoCom(SESSAO)
    const encerrarSessao = vi.fn().mockResolvedValue(undefined)
    await new Sair(armazenamento, { encerrarSessao }).executar()
    expect(armazenamento.obter()).toBeNull()
    expect(encerrarSessao).toHaveBeenCalledWith('tok-1')
  })

  it('sem sinal, a sessão local sai mesmo assim e o erro não chega à tela', async () => {
    const armazenamento = armazenamentoCom(SESSAO)
    const encerrarSessao = vi.fn().mockRejectedValue(new Error('sem internet'))
    await expect(new Sair(armazenamento, { encerrarSessao }).executar()).resolves.toBeUndefined()
    expect(armazenamento.obter()).toBeNull()
  })

  it('sem sessão, não chama a API', async () => {
    const encerrarSessao = vi.fn()
    await new Sair(armazenamentoCom(null), { encerrarSessao }).executar()
    expect(encerrarSessao).not.toHaveBeenCalled()
  })
})
