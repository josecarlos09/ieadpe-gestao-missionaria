import { ErroIndisponivel, ErroTempoEsgotado } from '@/application/erros'
import type { Arquivo } from '@/application/portas/arquivo'

import { traduzirErro } from './traduzir-erro'

export type MetodoHttp = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
export type ParametrosConsulta = Record<string, string | number | boolean | null | undefined>

export interface OpcoesRequisicao {
  metodo?: MetodoHttp
  corpo?: unknown
  parametros?: ParametrosConsulta
  /** Usa este token em vez do da sessão (ex.: logo após o login, antes de salvar a sessão). */
  token?: string
  /** Cabeçalhos extras (ex.: If-Match com a versão do registro). */
  cabecalhos?: Record<string, string>
  /**
   * Cancela o pedido (ex.: a busca anterior quando a pessoa continua digitando). Cancelado por
   * quem pediu não é falha de conexão: não marca o servidor como fora do ar.
   */
  sinal?: AbortSignal
  /**
   * Quanto esperar este pedido, quando ele demora mais que o comum (envio de e-mail com tentativas,
   * importação de planilha). Sem isto, vale o padrão do cliente.
   */
  tempoLimiteMs?: number
}

export type ArquivoBaixado = Arquivo

export interface ConfiguracaoClienteHttp {
  /** Ex.: "/missoes" (com o proxy do Vite) ou "https://api.exemplo.com/missoes". */
  urlBase: string
  obterToken: () => string | null
  /** Chamado quando a API responde 401 numa rota que exigia sessão. */
  aoPerderSessao: () => void
  fetch?: typeof fetch
  /** Quanto esperar a resposta antes de desistir. Padrão: 20 s (PDFs: 45 s). */
  tempoLimiteMs?: number
  /** Se o aparelho está sem internet. Padrão: o que o navegador sabe (`navigator.onLine`). */
  estaSemInternet?: () => boolean
  /**
   * Conexão (26/11/2026): um pedido ficou sem resposta (rede, tempo esgotado) ou a API disse que
   * está fora (502/503/504). O monitor de conexão passa a conferir a volta com espera progressiva.
   */
  aoFalharConexao?: (tipo: 'sem-internet' | 'servidor') => void
  /** A API respondeu (qualquer código que não seja de indisponibilidade). */
  aoResponder?: () => void
}

const TEMPO_LIMITE_MS = 20_000
const TEMPO_LIMITE_ARQUIVO_MS = 45_000

/** Respostas que dizem que o sistema está fora (proxy sem a API, API sobrecarregada ou sem banco). */
const SERVIDOR_FORA = new Set([502, 503, 504])

/** Retry-After em segundos ("5") ou data HTTP; vira milissegundos (no máximo 1 minuto). */
export function lerRetryAfter(valor: string | null): number | undefined {
  if (!valor) return undefined
  const segundos = Number(valor)
  const ms = Number.isFinite(segundos) ? segundos * 1000 : Date.parse(valor) - Date.now()
  return Number.isFinite(ms) && ms > 0 ? Math.min(ms, 60_000) : undefined
}

function navegadorSemInternet(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false
}

/**
 * Único ponto do front-end que fala HTTP.
 * Envia o token, serializa JSON e converte qualquer erro em um ErroAplicacao.
 */
export class ClienteHttp {
  private readonly configuracao: ConfiguracaoClienteHttp

  constructor(configuracao: ConfiguracaoClienteHttp) {
    this.configuracao = configuracao
  }

  async requisitar<T>(caminho: string, opcoes: OpcoesRequisicao = {}): Promise<T> {
    const resposta = await this.enviar(
      caminho,
      opcoes,
      'application/json',
      opcoes.tempoLimiteMs ?? this.configuracao.tempoLimiteMs ?? TEMPO_LIMITE_MS,
    )
    if (resposta.status === 204) {
      return undefined as T
    }
    return (await resposta.json()) as T
  }

  /** Baixa um PDF ou outro arquivo. O nome vem do cabeçalho Content-Disposition. */
  async baixarArquivo(caminho: string, parametros?: ParametrosConsulta): Promise<ArquivoBaixado> {
    // Aceitar JSON junto evita que a API devolva erro sem corpo (issue #2 do back-end).
    const resposta = await this.enviar(
      caminho,
      { parametros },
      'application/pdf, application/json',
      // O PDF é montado na hora pela API: espera mais que uma consulta.
      this.configuracao.tempoLimiteMs ?? TEMPO_LIMITE_ARQUIVO_MS,
    )
    return {
      conteudo: await resposta.blob(),
      nomeArquivo: extrairNomeArquivo(resposta.headers.get('Content-Disposition')) ?? 'arquivo.pdf',
    }
  }

  private async enviar(
    caminho: string,
    opcoes: OpcoesRequisicao,
    aceitar: string,
    tempoLimiteMs = this.configuracao.tempoLimiteMs ?? TEMPO_LIMITE_MS,
  ): Promise<Response> {
    const token = opcoes.token ?? this.configuracao.obterToken()
    const cabecalhos: Record<string, string> = { ...opcoes.cabecalhos, Accept: aceitar }
    if (token) cabecalhos.Authorization = `Bearer ${token}`
    const multipart = opcoes.corpo instanceof FormData
    // FormData (envio de arquivo): o navegador define o Content-Type com o separador das partes.
    if (opcoes.corpo !== undefined && !multipart) cabecalhos['Content-Type'] = 'application/json'

    const metodo = opcoes.metodo ?? 'GET'
    const executarFetch = this.configuracao.fetch ?? globalThis.fetch.bind(globalThis)
    // Com a internet lenta, o pedido podia ficar carregando para sempre.
    const controle = new AbortController()
    const relogio = setTimeout(() => controle.abort(), tempoLimiteMs)
    const cancelar = () => controle.abort()
    if (opcoes.sinal?.aborted) controle.abort()
    opcoes.sinal?.addEventListener('abort', cancelar)
    let resposta: Response
    try {
      resposta = await executarFetch(this.montarUrl(caminho, opcoes.parametros), {
        method: metodo,
        headers: cabecalhos,
        body:
          opcoes.corpo === undefined
            ? undefined
            : multipart
              ? (opcoes.corpo as FormData)
              : JSON.stringify(opcoes.corpo),
        signal: controle.signal,
      })
    } catch {
      if (opcoes.sinal?.aborted) throw new DOMException('Pedido cancelado.', 'AbortError')
      const semInternet = (this.configuracao.estaSemInternet ?? navegadorSemInternet)()
      this.configuracao.aoFalharConexao?.(semInternet ? 'sem-internet' : 'servidor')
      throw erroDeConexao(metodo, { semInternet, esgotou: controle.signal.aborted })
    } finally {
      clearTimeout(relogio)
      opcoes.sinal?.removeEventListener('abort', cancelar)
    }

    if (SERVIDOR_FORA.has(resposta.status)) {
      this.configuracao.aoFalharConexao?.('servidor')
    } else {
      this.configuracao.aoResponder?.()
    }
    if (!resposta.ok) {
      if (resposta.status === 401 && token) {
        this.configuracao.aoPerderSessao()
      }
      const erro = traduzirErro(resposta.status, await lerCorpoJson(resposta))
      erro.tentarAposMs = lerRetryAfter(resposta.headers.get('Retry-After'))
      throw erro
    }
    return resposta
  }

  private montarUrl(caminho: string, parametros?: ParametrosConsulta): string {
    const consulta = new URLSearchParams()
    for (const [chave, valor] of Object.entries(parametros ?? {})) {
      if (valor !== undefined && valor !== null && valor !== '') {
        consulta.append(chave, String(valor))
      }
    }
    const textoConsulta = consulta.toString()
    return `${this.configuracao.urlBase}${caminho}${textoConsulta ? `?${textoConsulta}` : ''}`
  }
}

/**
 * O pedido não teve resposta. A mensagem é para quem está na rua com o celular: diz o que
 * houve e o que fazer. Num salvamento que esgotou o tempo, a API pode ter gravado sem
 * conseguir responder; tentar de novo às cegas duplicaria a venda.
 */
function erroDeConexao(
  metodo: MetodoHttp,
  { semInternet, esgotou }: { semInternet: boolean; esgotou: boolean },
): ErroIndisponivel {
  const salvando = metodo !== 'GET'
  if (semInternet) {
    return new ErroIndisponivel(
      salvando
        ? 'Sem internet agora, e nada foi salvo. Confira o sinal e tente de novo.'
        : 'Sem internet agora. Confira o sinal e tente de novo.',
    )
  }
  if (esgotou) {
    return new ErroTempoEsgotado(
      salvando
        ? 'A internet está lenta e a resposta não chegou. Antes de tentar de novo, confira se já foi salvo.'
        : 'A internet está lenta e a resposta não chegou. Tente de novo.',
    )
  }
  return new ErroIndisponivel('Não deu para falar com o sistema agora. Tente de novo em instantes.')
}

async function lerCorpoJson(resposta: Response): Promise<unknown> {
  try {
    return await resposta.json()
  } catch {
    return undefined
  }
}

export function extrairNomeArquivo(contentDisposition: string | null): string | undefined {
  const correspondencia = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(contentDisposition ?? '')
  return correspondencia?.[1] ? decodeURIComponent(correspondencia[1]) : undefined
}
