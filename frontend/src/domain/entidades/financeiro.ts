import type { MotivoFim, Referencia } from './gestao'

/** Uma prestação de contas: o que voltou de um talão numa data (folhas vendidas = dinheiro recebido). */
export interface Prestacao {
  id: string
  talao: { id: string; numero: string; valorFace: number }
  agente: Referencia
  congregacao: Referencia
  area: Referencia
  dataPrestacao: Date
  quantidadeFolhas: number
  valorUnitario: number
  valorTotal: number
  finalizaTalao: boolean
  origem: 'MANUAL' | 'IMPORTACAO'
  observacoes?: string
  registradoPor?: string
  registradoEm: Date
  estornada: boolean
  estornadaEm?: Date
  estornadaPor?: string
  motivoEstorno?: string
}

/** Uma vez em que o agente recebeu um talão (e, se já acabou, como terminou). */
export interface MinhaEntrega {
  id: string
  talao: { id: string; numero: string; valorFace: number }
  inicio: Date
  fim?: Date
  motivoFim?: MotivoFim
}

export interface ItemPrestacao {
  talaoId: string
  quantidadeFolhas: number
  finalizaTalao: boolean
  observacoes?: string
}

export interface NovaPrestacao {
  agenteId: string
  /** Vazio = hoje. */
  dataPrestacao?: Date
  itens: ItemPrestacao[]
}

export interface TotalPrestacoes {
  quantidade: number
  folhas: number
  valor: number
}

export interface MeuResumo {
  taloesComigo: number
  folhasMes: number
  valorMes: number
  folhasAno: number
  valorAno: number
  valorTotal: number
}

export interface ValorAgrupado {
  id: string
  nome: string
  valor: number
  folhas: number
}

export interface Painel {
  desde: Date
  ate: Date
  indicadores: {
    folhasVendidas: number
    arrecadado: number
    quantidadePrestacoes: number
    taloesEntregues: number
    taloesFinalizados: number
    taloesDistribuidos: number
    taloesComAgente: number
    taloesDisponiveis: number
    agentesAtivos: number
    agentesInativos: number
    arrecadadoHoje: number
    arrecadadoMes: number
  }
  evolucaoMensal: { mes: string; valor: number; folhas: number }[]
  porArea: ValorAgrupado[]
  porCongregacao: ValorAgrupado[]
  desempenhoAgentes: ValorAgrupado[]
  situacaoTaloes: { situacao: string; quantidade: number }[]
  ultimasPrestacoes: Prestacao[]
}

export const TIPOS_RELATORIO = [
  'arrecadacao-periodo',
  'por-agente',
  'por-area',
  'por-congregacao',
  'geral',
] as const
export type TipoRelatorio = (typeof TIPOS_RELATORIO)[number]

export type TipoColuna = 'texto' | 'moeda' | 'inteiro' | 'data'

export interface Relatorio {
  tipo: TipoRelatorio
  titulo: string
  filtros: string
  colunas: { chave: string; titulo: string; tipo: TipoColuna }[]
  linhas: Record<string, string | number | null>[]
  totais: Record<string, number>
  geradoEm: Date
  /** Valor mês a mês (relatórios por agente e por congregação). */
  historico?: {
    meses: string[]
    linhas: { rotulo: string; valores: number[]; total: number }[]
    totais: number[]
  }
}

export interface FiltrosRelatorio {
  desde: Date
  ate: Date
  areaId?: string
  congregacaoId?: string
  agenteId?: string
}
