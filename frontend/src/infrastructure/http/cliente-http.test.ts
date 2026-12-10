import { describe, expect, it, vi } from 'vitest'

import {
  ErroAcessoNegado,
  ErroConflito,
  ErroIndisponivel,
  ErroNaoAutenticado,
  ErroRegraNegocio,
  ErroTempoEsgotado,
  ErroValidacao,
} from '@/application/erros'

import { ClienteHttp, extrairNomeArquivo } from './cliente-http'

function resposta(status: number, corpo?: unknown, cabecalhos?: Record<string, string>) {
  return new Response(corpo === undefined ? null : JSON.stringify(corpo), {
    status,
    headers: { 'Content-Type': 'application/json', ...cabecalhos },
  })
}

function criarCliente(respostaFalsa: Response | Error, token: string | null = 'tk') {
  const fetchFalso = vi.fn(async () => {
    if (respostaFalsa instanceof Error) throw respostaFalsa
    return respostaFalsa
  })
  const aoPerderSessao = vi.fn()
  const http = new ClienteHttp({
    urlBase: '/missoes',
    obterToken: () => token,
    aoPerderSessao,
    fetch: fetchFalso as unknown as typeof fetch,
  })
  return { http, fetchFalso, aoPerderSessao }
}

describe('ClienteHttp', () => {
  it('cancelado por quem pediu: aborta o fetch e não acusa falha de conexão', async () => {
    const aoFalharConexao = vi.fn()
    const fetchFalso = vi.fn(
      (_url: string, init: RequestInit) =>
        new Promise<Response>((_ok, falhar) => {
          init.signal?.addEventListener('abort', () =>
            falhar(new DOMException('abortado', 'AbortError')),
          )
        }),
    )
    const http = new ClienteHttp({
      urlBase: '/missoes',
      obterToken: () => 'tk',
      aoPerderSessao: vi.fn(),
      aoFalharConexao,
      fetch: fetchFalso as unknown as typeof fetch,
    })
    const controle = new AbortController()
    const pedido = http.requisitar('/usuarios/equipe', { sinal: controle.signal })
    controle.abort()
    await expect(pedido).rejects.toMatchObject({ name: 'AbortError' })
    expect(aoFalharConexao).not.toHaveBeenCalled()
  })

  it('envia token, JSON e só os parâmetros preenchidos', async () => {
    const { http, fetchFalso } = criarCliente(resposta(200, { ok: true }))
    await http.requisitar('/cliente', {
      metodo: 'POST',
      corpo: { nomeCliente: 'Ana' },
      parametros: { page: 0, nomeCliente: '', cidade: undefined, uf: 'PE' },
    })

    const [url, init] = fetchFalso.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('/missoes/cliente?page=0&uf=PE')
    expect(init.method).toBe('POST')
    expect(init.body).toBe('{"nomeCliente":"Ana"}')
    expect(init.headers).toMatchObject({
      Authorization: 'Bearer tk',
      'Content-Type': 'application/json',
    })
  })

  it('devolve undefined no 204 (DELETE)', async () => {
    const { http } = criarCliente(new Response(null, { status: 204 }))
    await expect(http.requisitar('/cliente/1', { metodo: 'DELETE' })).resolves.toBeUndefined()
  })

  it('converte 400 com detalhes em ErroValidacao com os campos', async () => {
    const { http } = criarCliente(
      resposta(400, {
        codigoErro: 400,
        mensagemErro: 'Erro de validação nos campos enviados',
        detalhesErro: { nomeCliente: 'O nome do cliente é obrigatório.' },
      }),
    )
    const erro = await http.requisitar('/cliente').catch((e: unknown) => e)
    expect(erro).toBeInstanceOf(ErroValidacao)
    expect((erro as ErroValidacao).campos).toEqual({
      nomeCliente: 'O nome do cliente é obrigatório.',
    })
  })

  it('converte 400 sem detalhes em regra de negócio, sem o prefixo técnico', async () => {
    const { http } = criarCliente(
      resposta(400, { codigoErro: 400, mensagemErro: 'Argumento ilegal: ESTOQUE INSUFICIENTE!' }),
    )
    await expect(http.requisitar('/fichas')).rejects.toEqual(
      new ErroRegraNegocio('Estoque insuficiente.', {
        status: 400,
        orientacao: 'Revise as informações e tente de novo.',
      }),
    )
  })

  it('encerra a sessão no 401 de uma rota autenticada', async () => {
    const { http, aoPerderSessao } = criarCliente(
      resposta(401, { codigoErro: 401, mensagemErro: 'x' }),
    )
    await expect(http.requisitar('/cliente')).rejects.toBeInstanceOf(ErroNaoAutenticado)
    expect(aoPerderSessao).toHaveBeenCalledOnce()
  })

  it('não encerra sessão no 401 do login (ainda não havia token)', async () => {
    const { http, aoPerderSessao } = criarCliente(
      resposta(401, { codigoErro: 401, mensagemErro: 'Senha inválida.' }),
      null,
    )
    await expect(http.requisitar('/autenticacao/login', { metodo: 'POST' })).rejects.toThrow(
      'Senha inválida.',
    )
    expect(aoPerderSessao).not.toHaveBeenCalled()
  })

  it.each([
    [403, ErroAcessoNegado],
    [409, ErroConflito],
    [500, ErroIndisponivel],
  ])('converte %i no erro de aplicação certo', async (status, tipo) => {
    const { http } = criarCliente(resposta(status, { codigoErro: status, mensagemErro: 'x' }))
    await expect(http.requisitar('/x')).rejects.toBeInstanceOf(tipo)
  })

  it('converte falha de rede em ErroIndisponivel', async () => {
    const { http } = criarCliente(new TypeError('Failed to fetch'))
    await expect(http.requisitar('/x')).rejects.toBeInstanceOf(ErroIndisponivel)
  })

  it('sem internet, diz isso; num salvamento, diz também que nada foi salvo', async () => {
    const http = new ClienteHttp({
      urlBase: '',
      obterToken: () => 'tk',
      aoPerderSessao: vi.fn(),
      fetch: vi.fn(async () => {
        throw new TypeError('Failed to fetch')
      }) as unknown as typeof fetch,
      estaSemInternet: () => true,
    })
    await expect(http.requisitar('/x')).rejects.toThrow(
      'Sem internet agora. Confira o sinal e tente de novo.',
    )
    await expect(http.requisitar('/x', { metodo: 'POST', corpo: {} })).rejects.toThrow(
      'Sem internet agora, e nada foi salvo.',
    )
  })

  it('desiste quando a resposta demora; num salvamento, pede para conferir antes de repetir', async () => {
    // Um fetch que só termina quando é cancelado, como numa internet que não responde.
    const fetchParado = vi.fn(
      (_: unknown, init?: RequestInit) =>
        new Promise<Response>((_resolver, rejeitar) => {
          init?.signal?.addEventListener('abort', () =>
            rejeitar(new DOMException('', 'AbortError')),
          )
        }),
    )
    const http = new ClienteHttp({
      urlBase: '',
      obterToken: () => 'tk',
      aoPerderSessao: vi.fn(),
      fetch: fetchParado as unknown as typeof fetch,
      tempoLimiteMs: 10,
      estaSemInternet: () => false,
    })

    const consulta = http.requisitar('/x')
    await expect(consulta).rejects.toBeInstanceOf(ErroTempoEsgotado)
    await expect(consulta).rejects.toThrow(
      'A internet está lenta e a resposta não chegou. Tente de novo.',
    )
    await expect(http.requisitar('/fichas', { metodo: 'POST', corpo: {} })).rejects.toThrow(
      'Antes de tentar de novo, confira se já foi salvo.',
    )
  })

  it('um pedido demorado (e-mail, importação) pode esperar mais que o padrão', async () => {
    const fetchLento = vi.fn(
      (_: unknown, init?: RequestInit) =>
        new Promise<Response>((resolver, rejeitar) => {
          const relogio = setTimeout(
            () => resolver(new Response('{"ok":true}', { status: 200 })),
            40,
          )
          init?.signal?.addEventListener('abort', () => {
            clearTimeout(relogio)
            rejeitar(new DOMException('', 'AbortError'))
          })
        }),
    )
    const http = new ClienteHttp({
      urlBase: '',
      obterToken: () => 'tk',
      aoPerderSessao: vi.fn(),
      fetch: fetchLento as unknown as typeof fetch,
      tempoLimiteMs: 10,
      estaSemInternet: () => false,
    })

    await expect(
      http.requisitar('/emails', { metodo: 'POST', corpo: {}, tempoLimiteMs: 1_000 }),
    ).resolves.toEqual({ ok: true })
  })

  it('baixa arquivo aceitando JSON junto e lê o nome do Content-Disposition', async () => {
    const { http, fetchFalso } = criarCliente(
      // Texto direto, e não um Blob: o Blob do jsdom não é o do Node em todo ambiente (pendência 11).
      new Response('%PDF', {
        status: 200,
        headers: { 'Content-Disposition': 'attachment; filename="relatorio-vendas.pdf"' },
      }),
    )
    const arquivo = await http.baixarArquivo('/relatorios/vendas/pdf', { inicio: '2026-11-01' })

    expect(arquivo.nomeArquivo).toBe('relatorio-vendas.pdf')
    const [, init] = fetchFalso.mock.calls[0] as unknown as [string, RequestInit]
    expect(init.headers).toMatchObject({ Accept: 'application/pdf, application/json' })
  })
})

describe('extrairNomeArquivo', () => {
  it.each([
    ['inline; filename=ficha-cesta-basica.pdf', 'ficha-cesta-basica.pdf'],
    ['attachment; filename="relatorio.pdf"', 'relatorio.pdf'],
    [null, undefined],
  ])('%s', (cabecalho, esperado) => {
    expect(extrairNomeArquivo(cabecalho)).toBe(esperado)
  })
})
