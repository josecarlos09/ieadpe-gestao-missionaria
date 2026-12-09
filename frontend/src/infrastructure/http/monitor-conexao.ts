import type { EstadoConexao, FonteConexao } from '@/application/portas/conexao'

export type { EstadoConexao, SituacaoConexao } from '@/application/portas/conexao'

/*
 * Situação da conexão com o sistema (26/11/2026). Diferencia o aparelho sem internet do servidor
 * fora do ar: estar "online" no navegador não quer dizer que a API responde, então a volta é
 * confirmada consultando a API (GET /actuator/health/readiness), e não só pelo evento do navegador.
 */

export interface OpcoesMonitorConexao {
  /** Consulta leve à API; `true` quando ela respondeu que está pronta. */
  verificar: () => Promise<boolean>
  /** Primeira espera depois da queda (dobra a cada falha). Padrão: 2 s. */
  esperaInicialMs?: number
  /** Espera máxima entre tentativas. Padrão: 30 s. */
  esperaMaximaMs?: number
  /** Tentativas automáticas antes de parar e oferecer "Tentar agora". Padrão: 8. */
  maximoTentativas?: number
  /** Quanto tempo a mensagem "voltou" fica na tela. Padrão: 4 s. */
  avisoDeVoltaMs?: number
  /** Para os testes: relógio e sorteio (variação de até 20% na espera, para os aparelhos não baterem juntos). */
  agora?: () => number
  sortear?: () => number
  /** Escuta os eventos online/offline do navegador. Padrão: sim, quando há `window`. */
  escutarNavegador?: boolean
}

type Ouvinte = (estado: EstadoConexao) => void

const CONECTADO: EstadoConexao = { situacao: 'conectado', tentativas: 0, esgotou: false }

/**
 * Reconexão automática com espera progressiva (2 s, 4 s, 8 s… até 30 s, com variação), um limite
 * de tentativas e a opção de tentar na hora. Para de tentar assim que a API responde. Nunca
 * repete uma operação: só confere se o sistema voltou; as telas recarregam as consultas.
 */
export class MonitorConexao implements FonteConexao {
  private estadoAtual: EstadoConexao = CONECTADO
  private readonly ouvintes = new Set<Ouvinte>()
  private readonly aoVoltar = new Set<() => void>()
  private relogio: ReturnType<typeof setTimeout> | undefined
  private relogioAviso: ReturnType<typeof setTimeout> | undefined
  private verificando = false
  private readonly opcoes: Required<Omit<OpcoesMonitorConexao, 'escutarNavegador'>>

  constructor(opcoes: OpcoesMonitorConexao) {
    this.opcoes = {
      esperaInicialMs: 2000,
      esperaMaximaMs: 30_000,
      maximoTentativas: 8,
      avisoDeVoltaMs: 4000,
      agora: () => Date.now(),
      sortear: Math.random,
      ...opcoes,
    }
    if ((opcoes.escutarNavegador ?? true) && typeof window !== 'undefined') {
      window.addEventListener('offline', () => this.informarFalha('sem-internet'))
      window.addEventListener('online', () => this.tentarAgora())
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        this.estadoAtual = { ...CONECTADO, situacao: 'sem-internet', ultimaQueda: 'sem-internet' }
      }
    }
  }

  estado(): EstadoConexao {
    return this.estadoAtual
  }

  observar(ouvinte: Ouvinte): () => void {
    this.ouvintes.add(ouvinte)
    return () => this.ouvintes.delete(ouvinte)
  }

  /** Chamado quando a conexão volta (as telas recarregam o que estava na tela). */
  aoRestabelecer(acao: () => void): () => void {
    this.aoVoltar.add(acao)
    return () => this.aoVoltar.delete(acao)
  }

  /** Um pedido não teve resposta (rede) ou a API respondeu que está fora (502/503/504). */
  informarFalha(tipo: 'sem-internet' | 'servidor'): void {
    if (tipo === 'sem-internet') {
      this.cancelarTentativa()
      this.mudar({
        situacao: 'sem-internet',
        tentativas: 0,
        esgotou: false,
        ultimaQueda: 'sem-internet',
      })
      return
    }
    const { situacao } = this.estadoAtual
    // Já caído e tentando (ou esperando o sinal): não começa outra sequência de tentativas.
    if (
      situacao === 'servidor-indisponivel' ||
      situacao === 'reconectando' ||
      situacao === 'sem-internet'
    )
      return
    this.mudar({
      situacao: 'servidor-indisponivel',
      tentativas: 0,
      esgotou: false,
      ultimaQueda: 'servidor',
    })
    this.agendar(0)
  }

  /** A API respondeu a um pedido qualquer: se estava caído, voltou. */
  informarSucesso(): void {
    const { situacao } = this.estadoAtual
    if (situacao === 'conectado' || situacao === 'restabelecida') return
    this.restabelecer()
  }

  /** "Tentar agora" (ou o navegador avisou que o sinal voltou): confere a API na hora. */
  tentarAgora(): void {
    this.cancelarTentativa()
    this.mudar({ ...this.estadoAtual, tentativas: 0, esgotou: false })
    void this.verificar()
  }

  private agendar(falhas: number): void {
    this.cancelarTentativa()
    if (falhas >= this.opcoes.maximoTentativas) {
      this.mudar({
        ...this.estadoAtual,
        situacao: 'servidor-indisponivel',
        tentativas: falhas,
        esgotou: true,
        proximaTentativaEm: undefined,
      })
      return
    }
    const base = Math.min(this.opcoes.esperaInicialMs * 2 ** falhas, this.opcoes.esperaMaximaMs)
    const espera = Math.round(base * (1 + 0.2 * this.opcoes.sortear()))
    this.mudar({
      ...this.estadoAtual,
      tentativas: falhas,
      proximaTentativaEm: this.opcoes.agora() + espera,
    })
    this.relogio = setTimeout(() => void this.verificar(), espera)
  }

  private async verificar(): Promise<void> {
    if (this.verificando) return
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      this.mudar({
        situacao: 'sem-internet',
        tentativas: 0,
        esgotou: false,
        ultimaQueda: 'sem-internet',
      })
      return
    }
    this.verificando = true
    const falhas = this.estadoAtual.tentativas
    this.mudar({ ...this.estadoAtual, situacao: 'reconectando', proximaTentativaEm: undefined })
    let respondeu: boolean
    try {
      respondeu = await this.opcoes.verificar()
    } catch {
      respondeu = false
    } finally {
      this.verificando = false
    }
    if (respondeu) {
      this.restabelecer()
      return
    }
    this.mudar({
      ...this.estadoAtual,
      situacao: 'servidor-indisponivel',
      ultimaQueda: this.estadoAtual.ultimaQueda ?? 'servidor',
    })
    this.agendar(falhas + 1)
  }

  private restabelecer(): void {
    this.cancelarTentativa()
    this.mudar({
      ...this.estadoAtual,
      situacao: 'restabelecida',
      tentativas: 0,
      esgotou: false,
      proximaTentativaEm: undefined,
    })
    for (const acao of this.aoVoltar) acao()
    clearTimeout(this.relogioAviso)
    this.relogioAviso = setTimeout(() => {
      if (this.estadoAtual.situacao === 'restabelecida') this.mudar(CONECTADO)
    }, this.opcoes.avisoDeVoltaMs)
  }

  private cancelarTentativa(): void {
    clearTimeout(this.relogio)
    this.relogio = undefined
  }

  private mudar(novo: EstadoConexao): void {
    this.estadoAtual = novo
    for (const ouvinte of this.ouvintes) ouvinte(novo)
  }
}

/** Verificação real: a sonda de prontidão da API, que é pública e leve (sem dados). */
export function verificarApi(urlBase: string, tempoLimiteMs = 5000): () => Promise<boolean> {
  return async () => {
    const controle = new AbortController()
    const relogio = setTimeout(() => controle.abort(), tempoLimiteMs)
    try {
      const resposta = await fetch(`${urlBase}/actuator/health/readiness`, {
        cache: 'no-store',
        signal: controle.signal,
      })
      return resposta.ok
    } catch {
      return false
    } finally {
      clearTimeout(relogio)
    }
  }
}
