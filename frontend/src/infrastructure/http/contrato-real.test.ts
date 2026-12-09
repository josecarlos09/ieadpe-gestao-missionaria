import { describe, expect, it, vi } from 'vitest'

import { ErroConflito, ErroIndisponivel, ErroRegraNegocio } from '@/application/erros'

import { ClienteHttp } from './cliente-http'
import { traduzirErro } from './traduzir-erro'

/**
 * Códigos que a API usa e que não estavam cobertos (conferidos contra a API em 21/11/2026):
 * 412 (If-Match desatualizado), 422 (RegraNegocioException), 429 (limite de login) e
 * 503 (banco fora do ar, com Retry-After).
 */
describe('traduzirErro: códigos adicionais da API', () => {
  it('412 vira conflito, com a mensagem da API e orientação de recarregar', () => {
    const erro = traduzirErro(412, {
      codigoErro: 412,
      mensagemErro:
        'O registro de usuário foi alterado por outra operação depois que você o carregou. Recarregue os dados e repita a alteração.',
    })
    expect(erro).toBeInstanceOf(ErroConflito)
    expect(erro.message).toMatch(/alterou este registro/)
    expect(erro.orientacao).toMatch(/Recarregue/)
  })

  it('422 sem campos é regra de negócio com a mensagem da API', () => {
    const erro = traduzirErro(422, {
      codigoErro: 422,
      mensagemErro: 'O pagamento excede o saldo em aberto da ficha (139.90).',
    })
    expect(erro).toBeInstanceOf(ErroRegraNegocio)
    expect(erro.message).toContain('excede o saldo')
  })

  it('429 é regra (aguardar), não "sistema fora do ar"', () => {
    const erro = traduzirErro(429, { codigoErro: 429, mensagemErro: 'Muitas tentativas.' })
    expect(erro).toBeInstanceOf(ErroRegraNegocio)
    expect(erro.orientacao).toMatch(/Aguarde/)
  })

  it('503 diz que nada foi gravado e não expõe a mensagem técnica', () => {
    const erro = traduzirErro(503, { codigoErro: 503, mensagemErro: 'JDBCConnectionException' })
    expect(erro).toBeInstanceOf(ErroIndisponivel)
    expect(erro.message).not.toContain('JDBC')
    expect(erro.orientacao).toMatch(/Nada foi gravado/)
  })
})

describe('ClienteHttp: tempo limite e cabeçalhos', () => {
  it('desiste depois do tempo limite com mensagem própria', async () => {
    const fetchLento = vi.fn(
      (_url: string, init?: RequestInit) =>
        new Promise<Response>((_, rejeitar) => {
          init?.signal?.addEventListener('abort', () =>
            rejeitar(new DOMException('abortado', 'AbortError')),
          )
        }),
    )
    const http = new ClienteHttp({
      urlBase: '/missoes',
      obterToken: () => 'tk',
      aoPerderSessao: vi.fn(),
      fetch: fetchLento as unknown as typeof fetch,
      tempoLimiteMs: 20,
    })
    await expect(http.requisitar('/fichas')).rejects.toThrow(/internet está lenta/)
  })

  it('envia cabeçalhos extras (If-Match) sem perder o token', async () => {
    const fetchFalso = vi.fn(async () => new Response('{}', { status: 200 }))
    const http = new ClienteHttp({
      urlBase: '/missoes',
      obterToken: () => 'tk',
      aoPerderSessao: vi.fn(),
      fetch: fetchFalso as unknown as typeof fetch,
    })
    await http.requisitar('/fichas/f1', {
      metodo: 'PATCH',
      corpo: {},
      cabecalhos: { 'If-Match': '"3"' },
    })
    const init = (fetchFalso.mock.calls[0] as unknown as [string, RequestInit])[1]
    expect(init.headers).toMatchObject({ 'If-Match': '"3"', Authorization: 'Bearer tk' })
  })
})
